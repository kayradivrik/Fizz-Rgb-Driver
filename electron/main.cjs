const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, execFile } = require('child_process');

let mainWindow = null;
let osdWindow = null;
let osdTimer = null;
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
  shutdownEngine();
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
