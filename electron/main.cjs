const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell, dialog, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, execFile } = require('child_process');

let mainWindow = null;
let osdWindow = null;
let osdTimer = null;
let hudWindow = null;
let hudTimer = null;
let hudConfig = { enabled: false, corner: 'top-left', opacity: 92, hotkey: 'Alt+Shift+H' };
let registeredHudHotkey = '';
let timerProc = null;
let timerState = { ok: true, locked: false, maxMs: 15.625, minMs: 0.5, currentMs: 1.0 };
let esportsZeroOverhead = false;
let tray = null;
let engineProc = null;
let isQuitting = false;
let engineQuitSent = false;
let currentState = null;

// Prevent benign EPIPE crashes if parent stdio closes on Windows exit
process.stdout?.on?.('error', (err) => {
  if (err && err.code === 'EPIPE') return;
});
process.stderr?.on?.('error', (err) => {
  if (err && err.code === 'EPIPE') return;
});

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
const startHidden = process.argv.includes('--hidden');
const CONFIG_PATH = path.join(app.getPath('userData'), 'shooter3-config.json');
const BASE_ASSET_DIR = app.isPackaged ? process.resourcesPath : path.join(__dirname, '..');
const K617_PROFILES_DIR = path.join(BASE_ASSET_DIR, 'k617-assets', 'profiles');
const K617_TEMPLATES_DIR = path.join(BASE_ASSET_DIR, 'k617-assets', 'templates');

function getEnginePath() {
  return path.join(BASE_ASSET_DIR, 'native', 'shooter3-engine.exe');
}

function getMixerPath() {
  return path.join(BASE_ASSET_DIR, 'native', 'mixer.exe');
}

function getTimerPath() {
  return path.join(BASE_ASSET_DIR, 'native', 'timer05.exe');
}

function createAppIcon(size = 0) {
  const candidates = [
    path.join(__dirname, 'icon.png'),
    path.join(BASE_ASSET_DIR, 'build', 'icon.png'),
    path.join(BASE_ASSET_DIR, 'k617-assets', 'icon.ico'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const img = nativeImage.createFromBuffer(fs.readFileSync(p));
        if (!img.isEmpty()) {
          return size > 0 ? img.resize({ width: size, height: size, quality: 'best' }) : img;
        }
      }
    } catch {}
  }
  return nativeImage.createEmpty();
}

function createTrayIcon() {
  return createAppIcon(32);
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
  if (isQuitting && cmd !== 'QUIT') return;
  if (
    !engineProc ||
    engineProc.killed ||
    engineProc.exitCode !== null ||
    !engineProc.stdin ||
    engineProc.stdin.destroyed ||
    !engineProc.stdin.writable
  ) {
    return;
  }
  try {
    engineProc.stdin.write(cmd + '\n', () => {});
  } catch {
    // ignore closed pipe during shutdown
  }
}

function shutdownEngine() {
  if (!engineProc || engineQuitSent) return;
  engineQuitSent = true;
  const proc = engineProc;
  try {
    if (proc.stdin && !proc.stdin.destroyed && proc.stdin.writable) {
      proc.stdin.write('QUIT\n', () => {
        try {
          proc.stdin.end();
        } catch {}
      });
    }
  } catch {
    // ignore
  }
  setTimeout(() => {
    try {
      if (proc && !proc.killed && proc.exitCode === null) proc.kill();
    } catch {}
  }, 400);
}

function startEngine() {
  if (isQuitting) return;
  const exe = getEnginePath();
  if (!fs.existsSync(exe)) {
    console.error('Native engine not found at:', exe);
    return;
  }

  engineQuitSent = false;
  engineProc = spawn(exe, [], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });

  // Always handle pipe errors so async EPIPE never surfaces as an Uncaught Exception
  engineProc.on('error', () => {});
  engineProc.stdin?.on('error', () => {});
  engineProc.stdout?.on('error', () => {});
  engineProc.stderr?.on('error', () => {});

  let buffer = '';
  engineProc.stdout.on('data', (chunk) => {
    if (isQuitting) return;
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
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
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
    if (!isQuitting) console.error('[engine stderr]', d.toString());
  });

  engineProc.on('exit', () => {
    engineProc = null;
    if (!isQuitting) {
      setTimeout(() => startEngine(), 1500);
    }
  });
}

function updateTrayMenu() {
  if (!tray || tray.isDestroyed() || isQuitting) return;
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
      label: 'Tüm Makro Döngülerini && Titreşimi Durdur',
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
        shutdownEngine();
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
    icon: createAppIcon(256),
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

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  startEngine();
  createWindow();

  tray = new Tray(createTrayIcon());
  tray.setToolTip('Gear Studio — Shooter III · K617 · Viper V3');
  tray.on('double-click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  updateTrayMenu();
});

app.on('before-quit', () => {
  isQuitting = true;
  if (osdTimer) {
    clearTimeout(osdTimer);
    osdTimer = null;
  }
  if (hudTimer) {
    clearInterval(hudTimer);
    hudTimer = null;
  }
  try {
    globalShortcut.unregisterAll();
  } catch {}
  stopTimerHelper();
  shutdownEngine();
  if (hudWindow && !hudWindow.isDestroyed()) hudWindow.destroy();
  if (osdWindow && !osdWindow.isDestroyed()) osdWindow.destroy();
  if (tray && !tray.isDestroyed()) tray.destroy();
});

/* ---- Window & Engine IPC ---- */
ipcMain.handle('window:minimize', () => mainWindow?.minimize());
ipcMain.handle('window:maximize', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.handle('window:hide', () => mainWindow?.hide());
ipcMain.handle('window:quit', () => {
  isQuitting = true;
  shutdownEngine();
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
    const iconCandidate = path.join(BASE_ASSET_DIR, 'k617-assets', 'icon.ico');
    const ok = shell.writeShortcutLink(desktopPath, 'replace', {
      target: process.execPath,
      args: app.isPackaged ? '' : `"${appDir}"`,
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

/* ---- Live PC Hardware Monitor (RTX 3060 Ti, PCIe x16, CPU, RAM, Disks) ---- */
let prevCpuTimes = null;
function getLiveCpuPercent() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const c of cpus) {
    idle += c.times.idle;
    total += c.times.user + c.times.nice + c.times.sys + c.times.irq + c.times.idle;
  }
  let pct = 0;
  if (prevCpuTimes) {
    const dIdle = idle - prevCpuTimes.idle;
    const dTotal = total - prevCpuTimes.total;
    if (dTotal > 0) pct = Math.max(0, Math.min(100, Math.round((1 - dIdle / dTotal) * 100)));
  }
  prevCpuTimes = { idle, total };
  return {
    model: (cpus[0]?.model || 'CPU').trim(),
    threads: cpus.length,
    speedMhz: cpus[0]?.speed || 0,
    loadPct: pct,
  };
}

function getFixedDisks() {
  const disks = [];
  for (let code = 67; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    const root = `${letter}:\\`;
    try {
      const st = fs.statfsSync(root);
      const totalBytes = st.blocks * st.bsize;
      const freeBytes = st.bavail * st.bsize;
      if (totalBytes > 1024 * 1024 * 1024) {
        const totalGb = totalBytes / 1073741824;
        const freeGb = freeBytes / 1073741824;
        const usedGb = totalGb - freeGb;
        disks.push({
          drive: `${letter}:`,
          totalGb: Number(totalGb.toFixed(1)),
          usedGb: Number(usedGb.toFixed(1)),
          freeGb: Number(freeGb.toFixed(1)),
          usedPct: Math.round((usedGb / totalGb) * 100),
        });
      }
    } catch {
      // drive not present
    }
  }
  return disks;
}

let lastGpuSnapshot = null;

function queryNvidiaGpu() {
  return new Promise((resolve) => {
    execFile(
      'nvidia-smi',
      [
        '--query-gpu=name,temperature.gpu,fan.speed,utilization.gpu,memory.used,memory.total,power.draw,power.limit,clocks.gr,clocks.mem,pcie.link.gen.current,pcie.link.gen.max,pcie.link.width.current,pcie.link.width.max',
        '--format=csv,noheader,nounits',
      ],
      { timeout: 2500, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) return resolve(null);
        const line = stdout.trim().split('\n')[0];
        if (!line) return resolve(null);
        const p = line.split(',').map((s) => s.trim());
        if (p.length < 14) return resolve(null);
        const num = (v) => {
          const n = parseFloat(v);
          return Number.isFinite(n) ? n : 0;
        };
        const gpu = {
          name: p[0],
          tempC: Math.round(num(p[1])),
          fanPct: Math.round(num(p[2])),
          loadPct: Math.round(num(p[3])),
          vramUsedMb: Math.round(num(p[4])),
          vramTotalMb: Math.round(num(p[5])),
          powerW: Number(num(p[6]).toFixed(1)),
          powerLimitW: Math.round(num(p[7])),
          coreMhz: Math.round(num(p[8])),
          memMhz: Math.round(num(p[9])),
          pcieGenCurrent: Math.round(num(p[10])),
          pcieGenMax: Math.round(num(p[11])),
          pcieWidthCurrent: Math.round(num(p[12])),
          pcieWidthMax: Math.round(num(p[13])),
        };
        lastGpuSnapshot = gpu;
        sendEngineCommand(`SYS_GPU ${gpu.tempC} ${gpu.loadPct}`);
        resolve(gpu);
      }
    );
  });
}

let cachedCpuTemp = null;
let cachedFans = [];
let lastWmiPoll = 0;

function pollOptionalThermalSensors() {
  return new Promise((resolve) => {
    const now = Date.now();
    if (now - lastWmiPoll < 4000) return resolve({ cpuTempC: cachedCpuTemp, fans: cachedFans });
    lastWmiPoll = now;
    const ps = `
      $t = $null; $fans = @();
      foreach ($ns in @('root/LibreHardwareMonitor','root/OpenHardwareMonitor')) {
        try {
          $s = Get-CimInstance -Namespace $ns -ClassName Sensor -ErrorAction Stop
          $ct = $s | Where-Object { $_.SensorType -eq 'Temperature' -and $_.Name -match 'CPU|Package|Tctl|Core' } | Select-Object -First 1
          if ($ct) { $t = [math]::Round($ct.Value, 1) }
          $fs = $s | Where-Object { $_.SensorType -eq 'Fan' -and $_.Value -gt 0 } | Select-Object -First 6 Name, Value
          foreach ($f in $fs) { $fans += @{ name = $f.Name; rpm = [math]::Round($f.Value) } }
          if ($t -ne $null -or $fans.Count -gt 0) { break }
        } catch {}
      }
      if ($t -eq $null) {
        try {
          $z = Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction Stop | Select-Object -First 1
          if ($z) { $t = [math]::Round(($z.CurrentTemperature / 10.0) - 273.15, 1) }
        } catch {}
      }
      @{ cpuTempC = $t; fans = $fans } | ConvertTo-Json -Compress
    `;
    execFile('powershell', ['-NoProfile', '-Command', ps], { timeout: 2500, windowsHide: true }, (err, stdout) => {
      if (!err && stdout) {
        try {
          const parsed = JSON.parse(stdout.trim());
          cachedCpuTemp = typeof parsed.cpuTempC === 'number' ? parsed.cpuTempC : null;
          cachedFans = Array.isArray(parsed.fans) ? parsed.fans : parsed.fans ? [parsed.fans] : [];
        } catch {}
      }
      resolve({ cpuTempC: cachedCpuTemp, fans: cachedFans });
    });
  });
}

ipcMain.handle('system:get-pc-stats', async () => {
  const cpu = getLiveCpuPercent();
  const totalRamGb = os.totalmem() / 1073741824;
  const freeRamGb = os.freemem() / 1073741824;
  const usedRamGb = totalRamGb - freeRamGb;
  if (esportsZeroOverhead) {
    return {
      cpu: { ...cpu, tempC: cachedCpuTemp },
      ram: {
        totalGb: Number(totalRamGb.toFixed(1)),
        usedGb: Number(usedRamGb.toFixed(1)),
        usedPct: Math.round((usedRamGb / totalRamGb) * 100),
      },
      gpu: lastGpuSnapshot,
      fans: cachedFans,
      disks: getFixedDisks(),
    };
  }
  const [gpu, extra] = await Promise.all([queryNvidiaGpu(), pollOptionalThermalSensors()]);
  return {
    cpu: { ...cpu, tempC: extra.cpuTempC },
    ram: {
      totalGb: Number(totalRamGb.toFixed(1)),
      usedGb: Number(usedRamGb.toFixed(1)),
      usedPct: Math.round((usedRamGb / totalRamGb) * 100),
    },
    gpu,
    fans: extra.fans,
    disks: getFixedDisks(),
  };
});

/* ---- Per-App Windows WASAPI Volume Mixer IPC ---- */
ipcMain.handle('audio:list-sessions', () => {
  return new Promise((resolve) => {
    const exe = getMixerPath();
    if (!fs.existsSync(exe)) return resolve([]);
    execFile(exe, ['list'], { timeout: 2500, windowsHide: true }, (err, stdout) => {
      if (err || !stdout) return resolve([]);
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        resolve([]);
      }
    });
  });
});

ipcMain.handle('audio:set-volume', (_ev, { pid, volume }) => {
  return new Promise((resolve) => {
    execFile(getMixerPath(), ['set', String(pid), String(volume)], { timeout: 2000, windowsHide: true }, () =>
      resolve(true)
    );
  });
});

ipcMain.handle('audio:set-mute', (_ev, { pid, muted }) => {
  return new Promise((resolve) => {
    execFile(getMixerPath(), ['mute', String(pid), muted ? '1' : '0'], { timeout: 2000, windowsHide: true }, () =>
      resolve(true)
    );
  });
});

/* ============================================================================
   E-SPOR PERFORMANS & DÜŞÜK GECİKME MERKEZİ
   - 0.5ms Precision Windows Timer (NtSetTimerResolution via native/timer05.exe)
   - Zero-Overhead Mode (pauses background WMI/GPU polling during gameplay)
   - Config Doctor (System Health Check & 1-Click Safe Fixes)
   - Background RAM Cleaner (Closes user-selected heavy apps safely)
   - In-Game Click-Through Mini Performance HUD + Global Hotkey
   ============================================================================ */

function stopTimerHelper() {
  if (!timerProc) {
    timerState = { ...timerState, locked: false };
    return;
  }
  const proc = timerProc;
  timerProc = null;
  timerState = { ...timerState, locked: false };
  try {
    if (proc.stdin && !proc.stdin.destroyed && proc.stdin.writable) {
      proc.stdin.write('QUIT\n', () => {
        try {
          proc.stdin.end();
        } catch {}
      });
    }
  } catch {}
  setTimeout(() => {
    try {
      if (proc && !proc.killed && proc.exitCode === null) proc.kill();
    } catch {}
  }, 250);
}

function queryTimerResolution() {
  return new Promise((resolve) => {
    if (timerProc && timerState.locked) return resolve(timerState);
    const exe = getTimerPath();
    if (!fs.existsSync(exe)) return resolve({ ok: false, locked: false, maxMs: 15.625, minMs: 0.5, currentMs: 1.0 });
    execFile(exe, ['--query'], { timeout: 2000, windowsHide: true }, (err, stdout) => {
      if (!err && stdout) {
        try {
          const parsed = JSON.parse(stdout.trim().split('\n')[0]);
          timerState = { ...timerState, ...parsed, locked: false };
          return resolve(timerState);
        } catch {}
      }
      resolve(timerState);
    });
  });
}

function setTimerLock(enabled) {
  return new Promise((resolve) => {
    if (!enabled) {
      stopTimerHelper();
      setTimeout(() => queryTimerResolution().then(resolve), 120);
      return;
    }
    if (timerProc && timerState.locked) return resolve(timerState);

    const exe = getTimerPath();
    if (!fs.existsSync(exe)) return resolve({ ok: false, locked: false, maxMs: 15.625, minMs: 0.5, currentMs: 1.0 });

    stopTimerHelper();
    const proc = spawn(exe, ['--lock', '5000'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    timerProc = proc;
    proc.on('error', () => {});
    proc.stdin?.on('error', () => {});
    proc.stdout?.on('error', () => {});
    proc.stderr?.on('error', () => {});

    let settled = false;
    let buf = '';
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    proc.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const nl = buf.indexOf('\n');
      if (nl !== -1) {
        try {
          const parsed = JSON.parse(buf.slice(0, nl).trim());
          timerState = { ...timerState, ...parsed };
        } catch {}
        finish(timerState);
      }
    });

    proc.on('exit', () => {
      if (timerProc === proc) {
        timerProc = null;
        timerState = { ...timerState, locked: false };
      }
      finish(timerState);
    });

    setTimeout(() => finish(timerState), 1500);
  });
}

ipcMain.handle('esports:get-timer', () => queryTimerResolution());
ipcMain.handle('esports:set-timer', (_ev, enabled) => setTimerLock(Boolean(enabled)));
ipcMain.handle('esports:set-zero-overhead', (_ev, enabled) => {
  esportsZeroOverhead = Boolean(enabled);
  return esportsZeroOverhead;
});

/* ---- Mini Performance HUD (Click-Through In-Game Bar) ---- */
function getHudBounds(corner) {
  const disp = screen.getPrimaryDisplay();
  const { width, height } = disp.workAreaSize;
  const w = 470;
  const h = 38;
  const pad = 16;
  switch (corner) {
    case 'top-right':
      return { x: width - w - pad, y: pad, width: w, height: h };
    case 'bottom-left':
      return { x: pad, y: height - h - pad, width: w, height: h };
    case 'bottom-right':
      return { x: width - w - pad, y: height - h - pad, width: w, height: h };
    case 'top-left':
    default:
      return { x: pad, y: pad, width: w, height: h };
  }
}

function buildHudShellHtml() {
  return `<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden;user-select:none;font-family:'JetBrains Mono','Cascadia Mono','Consolas',monospace;">
    <div id="pill" style="display:inline-flex;align-items:center;gap:10px;padding:6px 12px;border-radius:10px;background:rgba(9,9,11,0.88);border:1px solid rgba(255,255,255,0.10);color:#e4e4e7;font-size:11px;letter-spacing:0.01em;white-space:nowrap;">
      <span id="dot" style="width:6px;height:6px;border-radius:99px;background:#FF4D2E;flex-shrink:0;"></span>
      <span id="gpu">GPU --°C</span>
      <span style="color:#3f3f46;">|</span>
      <span id="fan">FAN --%</span>
      <span style="color:#3f3f46;">|</span>
      <span id="vram">VRAM --G</span>
      <span style="color:#3f3f46;">|</span>
      <span id="cpu">CPU --%</span>
      <span style="color:#3f3f46;">|</span>
      <span id="ram">RAM --%</span>
      <span style="color:#3f3f46;">|</span>
      <span id="clk" style="color:#a1a1aa;">--:--</span>
    </div>
  </body></html>`;
}

async function refreshHudContent() {
  if (!hudWindow || hudWindow.isDestroyed() || !hudConfig.enabled || isQuitting) return;
  try {
    const cpu = getLiveCpuPercent();
    const totalRam = os.totalmem();
    const usedPct = Math.round(((totalRam - os.freemem()) / totalRam) * 100);
    const gpu = (await queryNvidiaGpu()) || lastGpuSnapshot;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const gpuTemp = gpu ? `${gpu.tempC}°C` : '--';
    const gpuColor = gpu && gpu.tempC >= 78 ? '#FF4D2E' : gpu && gpu.tempC >= 68 ? '#f59e0b' : '#34d399';
    const fanText = gpu ? (gpu.fanPct === 0 ? '0RPM' : `${gpu.fanPct}%`) : '--';
    const vramText = gpu ? `${(gpu.vramUsedMb / 1024).toFixed(1)}G` : '--';
    const alpha = Math.max(0.35, Math.min(1, (hudConfig.opacity ?? 92) / 100)).toFixed(2);
    const dotCol = timerState.locked ? '#34d399' : '#FF4D2E';

    if (hudWindow && !hudWindow.isDestroyed() && !hudWindow.webContents.isDestroyed()) {
      hudWindow.webContents
        .executeJavaScript(
          `(() => {
            const pill = document.getElementById('pill');
            if (!pill) return;
            pill.style.background = 'rgba(9,9,11,${alpha})';
            document.getElementById('dot').style.background = '${dotCol}';
            const g = document.getElementById('gpu');
            g.textContent = 'GPU ${gpuTemp}';
            g.style.color = '${gpuColor}';
            document.getElementById('fan').textContent = 'FAN ${fanText}';
            document.getElementById('vram').textContent = 'VRAM ${vramText}';
            document.getElementById('cpu').textContent = 'CPU ${cpu.loadPct}%';
            document.getElementById('ram').textContent = 'RAM ${usedPct}%';
            document.getElementById('clk').textContent = '${hh}:${mm}';
          })()`
        )
        .catch(() => {});
    }
  } catch {}
}

function applyHudState(nextCfg) {
  hudConfig = { ...hudConfig, ...(nextCfg || {}) };

  // Register global shortcut if changed
  const desiredHotkey = String(hudConfig.hotkey || '').trim();
  if (desiredHotkey !== registeredHudHotkey) {
    if (registeredHudHotkey) {
      try {
        globalShortcut.unregister(registeredHudHotkey);
      } catch {}
      registeredHudHotkey = '';
    }
    if (desiredHotkey && app.isReady()) {
      try {
        const ok = globalShortcut.register(desiredHotkey, () => {
          applyHudState({ enabled: !hudConfig.enabled });
          if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
            mainWindow.webContents.send('hud:toggled', hudConfig.enabled);
          }
        });
        if (ok) registeredHudHotkey = desiredHotkey;
      } catch {}
    }
  }

  if (!hudConfig.enabled) {
    if (hudTimer) {
      clearInterval(hudTimer);
      hudTimer = null;
    }
    if (hudWindow && !hudWindow.isDestroyed()) {
      hudWindow.hide();
    }
    return hudConfig;
  }

  const bounds = getHudBounds(hudConfig.corner);
  if (!hudWindow || hudWindow.isDestroyed()) {
    hudWindow = new BrowserWindow({
      ...bounds,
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
    hudWindow.setAlwaysOnTop(true, 'screen-saver');
    hudWindow.setIgnoreMouseEvents(true);
    hudWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(buildHudShellHtml()));
    hudWindow.once('ready-to-show', () => {
      if (hudWindow && !hudWindow.isDestroyed() && hudConfig.enabled) {
        hudWindow.showInactive();
        refreshHudContent();
      }
    });
  } else {
    hudWindow.setBounds(bounds);
    hudWindow.showInactive();
    refreshHudContent();
  }

  if (!hudTimer) {
    hudTimer = setInterval(refreshHudContent, 2200);
  }
  return hudConfig;
}

ipcMain.handle('hud:configure', (_ev, cfg) => applyHudState(cfg));
ipcMain.handle('hud:get-config', () => hudConfig);

/* ---- Config Doctor (System Health Check & 1-Click Safe Fixes) ---- */
const FORTNITE_INI_PATH = path.join(
  process.env.LOCALAPPDATA || '',
  'FortniteGame',
  'Saved',
  'Config',
  'WindowsClient',
  'GameUserSettings.ini'
);

function runPowerShellJson(script, timeoutMs = 4500) {
  return new Promise((resolve) => {
    execFile('powershell', ['-NoProfile', '-Command', script], { timeout: timeoutMs, windowsHide: true }, (err, stdout) => {
      if (err || !stdout) return resolve(null);
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        resolve(null);
      }
    });
  });
}

ipcMain.handle('esports:health-check', async () => {
  const [sysData, gpu, timer] = await Promise.all([
    runPowerShellJson(`
      $dvr = (Get-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name GameDVR_Enabled -ErrorAction SilentlyContinue).GameDVR_Enabled
      $cap = (Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name AppCaptureEnabled -ErrorAction SilentlyContinue).AppCaptureEnabled
      $gm = (Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\GameBar' -Name AutoGameModeEnabled -ErrorAction SilentlyContinue).AutoGameModeEnabled
      $ms = (Get-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name MouseSpeed -ErrorAction SilentlyContinue).MouseSpeed
      $pwr = (powercfg /getactivescheme) -join ' '
      $ram = Get-CimInstance Win32_PhysicalMemory -ErrorAction SilentlyContinue
      $ramSpeed = ($ram | Measure-Object -Property ConfiguredClockSpeed -Maximum).Maximum
      $ramCount = ($ram | Measure-Object).Count
      $fnRun = [bool](Get-Process -Name 'FortniteClient-Win64-Shipping' -ErrorAction SilentlyContinue)
      @{ dvr=$dvr; cap=$cap; gm=$gm; ms=$ms; pwr=$pwr; ramSpeed=$ramSpeed; ramCount=$ramCount; fnRun=$fnRun } | ConvertTo-Json -Compress
    `),
    queryNvidiaGpu(),
    queryTimerResolution(),
  ]);

  const items = [];
  const dvrOff = sysData && Number(sysData.dvr) === 0 && Number(sysData.cap ?? 0) === 0;
  items.push({
    id: 'gamedvr',
    title: 'Windows GameDVR (Xbox Kaydı)',
    status: dvrOff ? 'ok' : 'warn',
    value: dvrOff ? 'Kapalı' : 'Açık (Gecikme yaratır)',
    detail: 'Arka plan video kancası kapatıldığında GPU kare kuyruğu rahatlar.',
    fixable: !dvrOff,
  });

  const gmOn = sysData && (sysData.gm === 1 || sysData.gm === null || sysData.gm === undefined);
  items.push({
    id: 'gamemode',
    title: 'Windows Oyun Modu',
    status: gmOn ? 'ok' : 'warn',
    value: gmOn ? 'Açık' : 'Kapalı',
    detail: 'Oyun sırasında Windows Update ve arka plan görevlerini bastırır.',
    fixable: !gmOn,
  });

  const pwrText = String(sysData?.pwr || '');
  const pwrHigh = /8c5e7fda|e9a42b02|Yüksek performans|High performance|Ultimate/i.test(pwrText);
  items.push({
    id: 'powerplan',
    title: 'Güç Planı',
    status: pwrHigh ? 'ok' : 'warn',
    value: pwrHigh ? 'Yüksek Performans' : 'Dengeli / Tasarruf',
    detail: 'İşlemci çekirdek park etmesini ve frekans düşüşlerini engeller.',
    fixable: !pwrHigh,
  });

  const mouseRaw = sysData && String(sysData.ms) === '0';
  items.push({
    id: 'mouse_accel',
    title: 'Windows Fare İvmesi',
    status: mouseRaw ? 'ok' : 'warn',
    value: mouseRaw ? 'Kapalı (Saf 1:1)' : 'Açık (İvmeli)',
    detail: 'Viper V3 için 1:1 tutarlı aim adına işaretçi ivmesi kapalı olmalı.',
    fixable: !mouseRaw,
  });

  const pcieOk = gpu ? gpu.pcieWidthCurrent >= gpu.pcieWidthMax && gpu.pcieWidthCurrent >= 16 : true;
  items.push({
    id: 'pcie_link',
    title: 'Ekran Kartı PCIe Hattı',
    status: gpu ? (pcieOk ? 'ok' : 'warn') : 'info',
    value: gpu ? `PCIe x${gpu.pcieWidthCurrent} / x${gpu.pcieWidthMax}` : 'Algılanamadı',
    detail: pcieOk ? 'RTX 3060 Ti tam x16 bant genişliğinde çalışıyor.' : 'Kart x16 altında çalışıyor, anakart yuvası/BIOS kontrol edilmeli.',
    fixable: false,
  });

  const ramSpeed = Number(sysData?.ramSpeed || 0);
  const ramOk = ramSpeed >= 3000;
  items.push({
    id: 'ram_xmp',
    title: 'RAM DOCP / XMP Profili',
    status: ramSpeed > 0 ? (ramOk ? 'ok' : 'warn') : 'info',
    value: ramSpeed > 0 ? `${ramSpeed} MHz (${sysData?.ramCount || 2} slot)` : 'Bilinmiyor',
    detail: ramOk ? 'Ryzen için yüksek bellek hızı aktif.' : '2133/2400 MHz düşük — BIOS üzerinden DOCP/XMP açılması önerilir.',
    fixable: false,
  });

  if (fs.existsSync(FORTNITE_INI_PATH)) {
    try {
      const txt = fs.readFileSync(FORTNITE_INI_PATH, 'utf8');
      const fsMode = /PreferredFullscreenMode=(\d+)/.exec(txt)?.[1] ?? '1';
      const gpuDbg = /bUseGPUCrashDebugging=(True|False)/i.exec(txt)?.[1] ?? 'False';
      const fnOk = fsMode === '0' && gpuDbg.toLowerCase() === 'false';
      items.push({
        id: 'fortnite_ini',
        title: 'Fortnite Tam Ekran & Debug',
        status: fnOk ? 'ok' : 'warn',
        value: fnOk
          ? 'Tam Ekran · Debug Kapalı'
          : `${fsMode === '0' ? 'Tam Ekran' : 'Pencereli Tam Ekran'}${gpuDbg.toLowerCase() === 'true' ? ' · GPU Debug Açık' : ''}`,
        detail: sysData?.fnRun
          ? 'Fortnite şu an açık — kalıcı düzeltme için önce oyunu kapatın.'
          : 'Gerçek Tam Ekran (0) DWM masaüstü gecikmesini kaldırır.',
        fixable: !fnOk && !sysData?.fnRun,
      });
    } catch {}
  }

  return {
    items,
    timer,
    fortniteRunning: Boolean(sysData?.fnRun),
    zeroOverhead: esportsZeroOverhead,
  };
});

ipcMain.handle('esports:fix-item', async (_ev, itemId) => {
  try {
    const targets = itemId === 'all' ? ['gamedvr', 'gamemode', 'powerplan', 'mouse_accel', 'fortnite_ini'] : [itemId];
    for (const id of targets) {
      if (id === 'gamedvr') {
        await runPowerShellJson(`
          Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_Enabled' -Type DWord -Value 0 -ErrorAction SilentlyContinue
          New-Item -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Force | Out-Null
          Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'AppCaptureEnabled' -Type DWord -Value 0 -ErrorAction SilentlyContinue
          @{ ok=$true } | ConvertTo-Json -Compress
        `);
      } else if (id === 'gamemode') {
        await runPowerShellJson(`
          New-Item -Path 'HKCU:\\Software\\Microsoft\\GameBar' -Force | Out-Null
          Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\GameBar' -Name 'AutoGameModeEnabled' -Type DWord -Value 1 -ErrorAction SilentlyContinue
          @{ ok=$true } | ConvertTo-Json -Compress
        `);
      } else if (id === 'powerplan') {
        await runPowerShellJson(`
          powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c 2>$null
          @{ ok=$true } | ConvertTo-Json -Compress
        `);
      } else if (id === 'mouse_accel') {
        await runPowerShellJson(`
          Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseSpeed' -Value '0'
          Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold1' -Value '0'
          Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold2' -Value '0'
          @{ ok=$true } | ConvertTo-Json -Compress
        `);
      } else if (id === 'fortnite_ini' && fs.existsSync(FORTNITE_INI_PATH)) {
        const check = await runPowerShellJson(
          `@{ running=[bool](Get-Process -Name 'FortniteClient-Win64-Shipping' -ErrorAction SilentlyContinue) } | ConvertTo-Json -Compress`
        );
        if (check?.running) continue;
        let txt = fs.readFileSync(FORTNITE_INI_PATH, 'utf8');
        txt = txt.replace(/PreferredFullscreenMode=\d+/g, 'PreferredFullscreenMode=0');
        txt = txt.replace(/LastConfirmedFullscreenMode=\d+/g, 'LastConfirmedFullscreenMode=0');
        txt = txt.replace(/bUseGPUCrashDebugging=True/gi, 'bUseGPUCrashDebugging=False');
        txt = txt.replace(/bDisableMouseAcceleration=False/gi, 'bDisableMouseAcceleration=True');
        fs.writeFileSync(FORTNITE_INI_PATH, txt, 'utf8');
      }
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
});

/* ---- Safe Background RAM Cleaner (User-Selected Apps Only) ---- */
const SAFE_CLOSABLE_APPS = [
  { proc: 'firefox', label: 'Mozilla Firefox' },
  { proc: 'chrome', label: 'Google Chrome' },
  { proc: 'msedge', label: 'Microsoft Edge' },
  { proc: 'opera', label: 'Opera Tarayıcı' },
  { proc: 'brave', label: 'Brave Tarayıcı' },
  { proc: 'Spotify', label: 'Spotify' },
  { proc: 'NZXT CAM', label: 'NZXT CAM' },
  { proc: 'EpicWebHelper', label: 'Epic Web Helper' },
  { proc: 'steamwebhelper', label: 'Steam Web Helper' },
  { proc: 'obs64', label: 'OBS Studio' },
  { proc: 'Discord', label: 'Discord' },
  { proc: 'Code', label: 'VS Code' },
  { proc: 'WhatsApp', label: 'WhatsApp' },
  { proc: 'Telegram', label: 'Telegram' },
];

ipcMain.handle('esports:list-heavy-apps', async () => {
  const namesCsv = SAFE_CLOSABLE_APPS.map((a) => `'${a.proc}'`).join(',');
  const raw = await runPowerShellJson(`
    $targets = @(${namesCsv})
    $res = @()
    foreach ($t in $targets) {
      $ps = Get-Process -Name $t -ErrorAction SilentlyContinue
      if ($ps) {
        $mb = [math]::Round((($ps | Measure-Object WorkingSet64 -Sum).Sum / 1MB))
        if ($mb -gt 0) {
          $res += @{ proc = $t; count = ($ps | Measure-Object).Count; memMb = $mb }
        }
      }
    }
    ConvertTo-Json -InputObject $res -Compress
  `);
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list
    .map((item) => {
      const meta = SAFE_CLOSABLE_APPS.find((a) => a.proc.toLowerCase() === String(item.proc).toLowerCase());
      return {
        proc: item.proc,
        label: meta ? meta.label : item.proc,
        count: Number(item.count || 1),
        memMb: Number(item.memMb || 0),
      };
    })
    .sort((a, b) => b.memMb - a.memMb);
});

ipcMain.handle('esports:close-apps', async (_ev, procNames) => {
  if (!Array.isArray(procNames) || procNames.length === 0) return { ok: true, freedMb: 0, closed: [] };
  const allowed = new Set(SAFE_CLOSABLE_APPS.map((a) => a.proc.toLowerCase()));
  const filtered = procNames.filter((p) => allowed.has(String(p).toLowerCase()));
  if (filtered.length === 0) return { ok: true, freedMb: 0, closed: [] };

  const psList = filtered.map((p) => `'${String(p).replace(/'/g, '')}'`).join(',');
  const res = await runPowerShellJson(`
    $before = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
    $closed = @()
    foreach ($n in @(${psList})) {
      $ps = Get-Process -Name $n -ErrorAction SilentlyContinue
      if ($ps) {
        Stop-Process -Name $n -Force -ErrorAction SilentlyContinue
        $closed += $n
      }
    }
    Start-Sleep -Milliseconds 300
    $after = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
    $freedMb = [math]::Max(0, [math]::Round(($after - $before) / 1024))
    @{ ok = $true; freedMb = $freedMb; closed = $closed } | ConvertTo-Json -Compress
  `);
  return res || { ok: true, freedMb: 0, closed: filtered };
});

/* ---- Safe System Cache Scanner & Cleaner (Pure Node FS, Zero Registry Risk) ---- */
function getCacheCategories() {
  const localApp = process.env.LOCALAPPDATA || '';
  const appData = process.env.APPDATA || '';
  const winDir = process.env.SystemRoot || 'C:\\Windows';
  const tempDir = os.tmpdir();

  const epicWebDirs = [];
  const epicSaved = path.join(localApp, 'EpicGamesLauncher', 'Saved');
  try {
    if (fs.existsSync(epicSaved)) {
      for (const entry of fs.readdirSync(epicSaved)) {
        if (/^webcache/i.test(entry)) epicWebDirs.push(path.join(epicSaved, entry));
      }
    }
  } catch {}

  return [
    {
      id: 'user_temp',
      label: 'Kullanıcı Geçici Dosyaları (%TEMP%)',
      note: 'Eski kurulum ve uygulama artıkları — her zaman güvenle temizlenir',
      defaultChecked: true,
      paths: [tempDir],
    },
    {
      id: 'win_temp',
      label: 'Windows Sistem Temp',
      note: 'Erişilebilir sistem geçici dosyaları (kilitli olanlar atlanır)',
      defaultChecked: true,
      paths: [path.join(winDir, 'Temp')],
    },
    {
      id: 'crash_dumps',
      label: 'Crash Dumps & Hata Raporları',
      note: 'Çöken uygulamalardan kalan .dmp dosyaları',
      defaultChecked: true,
      paths: [
        path.join(localApp, 'CrashDumps'),
        path.join(localApp, 'Microsoft', 'Windows', 'WER', 'ReportArchive'),
      ],
    },
    {
      id: 'app_webcache',
      label: 'Discord & Epic Web Önbelleği',
      note: 'Sadece görsel/web cache (giriş oturumlarına dokunmaz)',
      defaultChecked: true,
      paths: [
        path.join(appData, 'discord', 'Cache', 'Cache_Data'),
        path.join(appData, 'discord', 'Code Cache'),
        path.join(appData, 'discord', 'GPUCache'),
        ...epicWebDirs,
      ],
    },
    {
      id: 'dx_shader',
      label: 'DirectX Shader Önbelleği',
      note: 'İsteğe bağlı — temizlenince ilk oyunda shader yeniden derlenir',
      defaultChecked: false,
      paths: [path.join(localApp, 'D3DSCache')],
    },
    {
      id: 'nv_shader',
      label: 'NVIDIA DX / GL Shader Önbelleği',
      note: 'İsteğe bağlı — takılma/sürücü güncellemesi sonrası önerilir',
      defaultChecked: false,
      paths: [
        path.join(localApp, 'NVIDIA', 'DXCache'),
        path.join(localApp, 'NVIDIA', 'GLCache'),
      ],
    },
  ];
}

function walkDirStats(dirPath, depth = 0) {
  let bytes = 0;
  let files = 0;
  if (depth > 8 || !dirPath || !fs.existsSync(dirPath)) return { bytes, files };
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return { bytes, files };
  }
  for (const ent of entries) {
    const full = path.join(dirPath, ent.name);
    try {
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) {
        const sub = walkDirStats(full, depth + 1);
        bytes += sub.bytes;
        files += sub.files;
      } else if (ent.isFile()) {
        const st = fs.statSync(full);
        bytes += st.size;
        files += 1;
      }
    } catch {
      // skip inaccessible
    }
  }
  return { bytes, files };
}

function cleanDirContents(dirPath) {
  let freedBytes = 0;
  let deletedFiles = 0;
  if (!dirPath || !fs.existsSync(dirPath)) return { freedBytes, deletedFiles };
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return { freedBytes, deletedFiles };
  }
  for (const ent of entries) {
    const full = path.join(dirPath, ent.name);
    try {
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) {
        const sub = cleanDirContents(full);
        freedBytes += sub.freedBytes;
        deletedFiles += sub.deletedFiles;
        try {
          fs.rmdirSync(full);
        } catch {}
      } else if (ent.isFile()) {
        const st = fs.statSync(full);
        fs.unlinkSync(full);
        freedBytes += st.size;
        deletedFiles += 1;
      }
    } catch {
      // file in use / permission denied -> safely skip
    }
  }
  return { freedBytes, deletedFiles };
}

ipcMain.handle('esports:scan-caches', () => {
  const cats = getCacheCategories();
  return cats.map((c) => {
    let bytes = 0;
    let files = 0;
    for (const p of c.paths) {
      const st = walkDirStats(p);
      bytes += st.bytes;
      files += st.files;
    }
    return {
      id: c.id,
      label: c.label,
      note: c.note,
      defaultChecked: c.defaultChecked,
      sizeMb: Number((bytes / 1048576).toFixed(1)),
      files,
    };
  });
});

ipcMain.handle('esports:clean-caches', (_ev, ids) => {
  if (!Array.isArray(ids) || ids.length === 0) return { ok: true, freedMb: 0, deletedFiles: 0 };
  const wanted = new Set(ids.map((x) => String(x)));
  const cats = getCacheCategories().filter((c) => wanted.has(c.id));
  let freedBytes = 0;
  let deletedFiles = 0;
  for (const c of cats) {
    for (const p of c.paths) {
      const r = cleanDirContents(p);
      freedBytes += r.freedBytes;
      deletedFiles += r.deletedFiles;
    }
  }
  return {
    ok: true,
    freedMb: Number((freedBytes / 1048576).toFixed(1)),
    deletedFiles,
  };
});
