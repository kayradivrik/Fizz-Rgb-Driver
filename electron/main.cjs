const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

let mainWindow = null;
let osdWindow = null;
let osdTimer = null;
let tray = null;
let engineProc = null;
let isQuitting = false;
let currentState = null;

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
const startHidden = process.argv.includes('--hidden');
const CONFIG_PATH = path.join(app.getPath('userData'), 'shooter3-config.json');
const K617_PROFILES_DIR = path.join(__dirname, '..', 'k617-assets', 'profiles');
const K617_TEMPLATES_DIR = path.join(__dirname, '..', 'k617-assets', 'templates');

function getEnginePath() {
  return path.join(__dirname, '..', 'native', 'shooter3-engine.exe');
}

function createTrayIcon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="7" fill="#0a0a0b"/>
    <rect x="1" y="1" width="30" height="30" rx="6" fill="none" stroke="#27272a" stroke-width="1.5"/>
    <circle cx="16" cy="16" r="6" fill="#ff4d2e"/>
  </svg>`;
  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
}

/* ---- Sleek Click-Through In-Game Mini OSD Overlay ---- */
function showOsd(title, subtitle = '', accent = '#FF4D2E') {
  try {
    const disp = screen.getPrimaryDisplay();
    const { width } = disp.workAreaSize;
    const osdW = 310;
    const osdH = 66;
    const x = width - osdW - 22;
    const y = 22;

    if (!osdWindow || osdWindow.isDestroyed()) {
      osdWindow = new BrowserWindow({
        width: osdW,
        height: osdH,
        x,
        y,
        frame: false,
        transparent: true,
        resizable: false,
        movable: false,
        focusable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        hasShadow: false,
        show: false,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      osdWindow.setAlwaysOnTop(true, 'screen-saver');
      osdWindow.setIgnoreMouseEvents(true);
    } else {
      osdWindow.setBounds({ x, y, width: osdW, height: osdH });
    }

    const esc = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const html = `<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden;font-family:'Segoe UI Variable Text','Segoe UI',sans-serif;user-select:none;">
      <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:12px;background:rgba(12,12,15,0.92);border:1px solid rgba(255,255,255,0.12);box-shadow:0 12px 28px rgba(0,0,0,0.65);backdrop-filter:blur(12px);">
        <span style="width:8px;height:8px;border-radius:99px;background:${esc(accent)};box-shadow:0 0 12px ${esc(accent)};flex-shrink:0;"></span>
        <div style="min-width:0;">
          <div style="color:#ffffff;font-size:12px;font-weight:700;letter-spacing:0.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(title)}</div>
          ${subtitle ? `<div style="color:#a1a1aa;font-size:11px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(subtitle)}</div>` : ''}
        </div>
      </div>
    </body></html>`;

    osdWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    osdWindow.showInactive();

    if (osdTimer) clearTimeout(osdTimer);
    osdTimer = setTimeout(() => {
      if (osdWindow && !osdWindow.isDestroyed()) osdWindow.hide();
    }, 1900);
  } catch (e) {
    console.error('OSD error:', e);
  }
}

function sendEngineCommand(cmd) {
  if (engineProc && engineProc.stdin && !engineProc.killed) {
    try {
      engineProc.stdin.write(cmd + '\n');
    } catch (e) {
      console.error('Engine stdin write failed:', e);
    }
  }
}

function startEngine() {
  const exe = getEnginePath();
  if (!fs.existsSync(exe)) {
    console.error('Native engine not found at:', exe);
    return;
  }

  engineProc = spawn(exe, [], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });

  let buffer = '';
  engineProc.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let nl;
    while ((nl = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.type === 'state') {
          currentState = msg;
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('engine:message', msg);
        }
        if (msg.type === 'desktop_toggle') {
          updateTrayMenu();
        }
      } catch {
        // ignore partial line
      }
    }
  });

  engineProc.stderr.on('data', (d) => {
    console.error('[engine stderr]', d.toString());
  });

  engineProc.on('exit', () => {
    engineProc = null;
    if (!isQuitting) {
      setTimeout(() => startEngine(), 1500);
    }
  });
}

function updateTrayMenu() {
  if (!tray) return;
  const desktopOn = currentState?.desktopMode ? true : false;
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Gear Studio — Shooter III · K617 · Viper V3', enabled: false },
    { type: 'separator' },
    {
      label: 'Pencereyi Göster',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: desktopOn ? 'PC Kontrol Modu: AÇIK (Kapat)' : 'PC Kontrol Modu: KAPALI (Aç)',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('tray:toggle-desktop');
        }
      },
    },
    {
      label: 'Tüm Makro Döngülerini & Titreşimi Durdur',
      click: () => {
        sendEngineCommand('STOP_MACROS');
        sendEngineCommand('PATTERN stop');
      },
    },
    { type: 'separator' },
    {
      label: 'Çıkış',
      click: () => {
        isQuitting = true;
        sendEngineCommand('QUIT');
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1060,
    minHeight: 700,
    backgroundColor: '#0A0A0B',
    frame: false,
    titleBarStyle: 'hidden',
    show: !startHidden,
    icon: createTrayIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
  if (process.env.VITE_DEV_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_URL);
  } else if (isDev && !fs.existsSync(distIndex)) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(distIndex);
  }

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

app.whenReady().then(() => {
  startEngine();
  createWindow();

  tray = new Tray(createTrayIcon());
  tray.setToolTip('Gear Studio — Shooter III · K617 · Viper V3');
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  updateTrayMenu();
});

app.on('before-quit', () => {
  isQuitting = true;
  sendEngineCommand('QUIT');
  if (osdWindow && !osdWindow.isDestroyed()) osdWindow.destroy();
});

/* ---- Window & Engine IPC ---- */
ipcMain.handle('window:minimize', () => mainWindow?.minimize());
ipcMain.handle('window:maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.handle('window:hide', () => mainWindow?.hide());
ipcMain.handle('window:quit', () => {
  isQuitting = true;
  sendEngineCommand('QUIT');
  app.quit();
});

ipcMain.handle('engine:cmd', (_ev, cmd) => {
  sendEngineCommand(cmd);
  if (typeof cmd === 'string' && cmd.startsWith('DESKTOP ')) {
    setTimeout(updateTrayMenu, 100);
  }
  return true;
});

ipcMain.handle('engine:get-state', () => currentState);

ipcMain.handle('osd:show', (_ev, { title, subtitle, accent }) => {
  showOsd(title, subtitle, accent);
  return true;
});

ipcMain.handle('config:load', () => {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch (e) {
    console.error('Config load error:', e);
  }
  return null;
});

ipcMain.handle('config:save', (_ev, data) => {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (e) {
    console.error('Config save error:', e);
    return false;
  }
});

ipcMain.handle('shell:open', (_ev, target) => {
  if (target) shell.openExternal(target).catch(() => shell.openPath(target));
});

/* ---- Redragon K617 Profiles & Firmware Templates IPC ---- */
function listK617ProfilesSync() {
  try {
    if (!fs.existsSync(K617_PROFILES_DIR)) return [];
    const files = fs.readdirSync(K617_PROFILES_DIR).filter((f) => f.endsWith('.json'));
    return files
      .map((file) => {
        try {
          const raw = JSON.parse(fs.readFileSync(path.join(K617_PROFILES_DIR, file), 'utf8'));
          return {
            id: file.replace(/\.json$/i, ''),
            file,
            name: raw.name || file.replace(/\.json$/i, ''),
            colors: raw.colors || {},
          };
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

ipcMain.handle('k617:list-profiles', () => listK617ProfilesSync());

ipcMain.handle('k617:save-profile', (_ev, { id, name, colors }) => {
  try {
    fs.mkdirSync(K617_PROFILES_DIR, { recursive: true });
    const safeId = String(id || name || 'custom')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const filePath = path.join(K617_PROFILES_DIR, `${safeId}.json`);
    fs.writeFileSync(filePath, JSON.stringify({ name: name || safeId, colors }, null, 2), 'utf8');
    return { ok: true, id: safeId };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('k617:delete-profile', (_ev, id) => {
  try {
    const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = path.join(K617_PROFILES_DIR, `${safeId}.json`);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('k617:send-firmware', (_ev, { effectName, color, speed, brightness }) => {
  try {
    const tplPath = path.join(K617_TEMPLATES_DIR, `${effectName}.json`);
    if (!fs.existsSync(tplPath)) return false;
    const rawFrames = JSON.parse(fs.readFileSync(tplPath, 'utf8'));
    const frames = rawFrames.map((f) => Buffer.from(f));
    if (color && frames[1] && frames[1].length >= 32) {
      frames[1][29] = Math.max(0, Math.min(255, Math.round(color[0])));
      frames[1][30] = Math.max(0, Math.min(255, Math.round(color[1])));
      frames[1][31] = Math.max(0, Math.min(255, Math.round(color[2])));
    }
    if (frames[4] && frames[4].length >= 72) {
      const sNib = Math.max(1, Math.min(4, Math.round(speed || 3)));
      const bNib = Math.max(1, Math.min(4, Math.round(brightness || 4)));
      const packed = ((sNib & 0x0f) << 4) | (bNib & 0x0f);
      frames[4][69] = packed;
      frames[4][71] = packed;
    }
    const outPath = path.join(app.getPath('temp'), 'k617_fw_burst.bin');
    fs.writeFileSync(outPath, Buffer.concat(frames));
    sendEngineCommand(`KBD_FW_FILE ${outPath}`);
    return true;
  } catch {
    return false;
  }
});

/* ---- System: Windows Autostart, Backup Export/Import, Desktop Shortcut ---- */
ipcMain.handle('system:get-autostart', () => {
  try {
    const s = app.getLoginItemSettings();
    return Boolean(s.openAtLogin);
  } catch {
    return false;
  }
});

ipcMain.handle('system:set-autostart', (_ev, enabled) => {
  try {
    const appDir = path.join(__dirname, '..');
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath,
      args: [appDir, '--hidden'],
    });
    return true;
  } catch (e) {
    console.error('Autostart error:', e);
    return false;
  }
});

ipcMain.handle('system:export-backup', async (_ev, configData) => {
  try {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Gear Studio Yedek Dışa Aktar',
      defaultPath: path.join(app.getPath('desktop'), 'gear-studio-backup.json'),
      filters: [{ name: 'JSON Yedek', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false };
    const bundle = {
      version: 2,
      exportedAt: new Date().toISOString(),
      config: configData,
      k617Profiles: listK617ProfilesSync(),
    };
    fs.writeFileSync(res.filePath, JSON.stringify(bundle, null, 2), 'utf8');
    return { ok: true, path: res.filePath };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

ipcMain.handle('system:import-backup', async () => {
  try {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Gear Studio Yedek İçe Aktar',
      filters: [{ name: 'JSON Yedek', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return { ok: false };
    const bundle = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
    if (Array.isArray(bundle.k617Profiles)) {
      fs.mkdirSync(K617_PROFILES_DIR, { recursive: true });
      for (const p of bundle.k617Profiles) {
        if (p && p.id && p.colors) {
          const safeId = String(p.id).replace(/[^a-zA-Z0-9_-]/g, '_');
          fs.writeFileSync(
            path.join(K617_PROFILES_DIR, `${safeId}.json`),
            JSON.stringify({ name: p.name || safeId, colors: p.colors }, null, 2),
            'utf8'
          );
        }
      }
    }
    return { ok: true, config: bundle.config || null };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

ipcMain.handle('system:create-shortcut', () => {
  try {
    const appDir = path.join(__dirname, '..');
    const desktopPath = path.join(app.getPath('desktop'), 'Gear Studio.lnk');
    const iconCandidate = path.join(appDir, 'k617-assets', 'icon.ico');
    const ok = shell.writeShortcutLink(desktopPath, 'replace', {
      target: process.execPath,
      args: `"${appDir}"`,
      cwd: appDir,
      description: 'Gear Studio — Fantech Shooter III · Redragon K617 · Razer Viper V3',
      icon: fs.existsSync(iconCandidate) ? iconCandidate : process.execPath,
      iconIndex: 0,
    });
    return { ok, path: desktopPath };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});
