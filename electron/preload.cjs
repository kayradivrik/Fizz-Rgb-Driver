const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shooter3', {
  sendCommand: (cmd) => ipcRenderer.invoke('engine:cmd', cmd),
  getState: () => ipcRenderer.invoke('engine:get-state'),
  onEngineMessage: (cb) => {
    const handler = (_event, msg) => cb(msg);
    ipcRenderer.on('engine:message', handler);
    return () => ipcRenderer.removeListener('engine:message', handler);
  },
  onTrayToggleDesktop: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('tray:toggle-desktop', handler);
    return () => ipcRenderer.removeListener('tray:toggle-desktop', handler);
  },
  showOsd: (payload) => ipcRenderer.invoke('osd:show', payload),
  loadConfig: () => ipcRenderer.invoke('config:load'),
  saveConfig: (data) => ipcRenderer.invoke('config:save', data),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  hideToTray: () => ipcRenderer.invoke('window:hide'),
  quit: () => ipcRenderer.invoke('window:quit'),
  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  listK617Profiles: () => ipcRenderer.invoke('k617:list-profiles'),
  saveK617Profile: (p) => ipcRenderer.invoke('k617:save-profile', p),
  deleteK617Profile: (id) => ipcRenderer.invoke('k617:delete-profile', id),
  sendK617Firmware: (p) => ipcRenderer.invoke('k617:send-firmware', p),
  getAutostart: () => ipcRenderer.invoke('system:get-autostart'),
  setAutostart: (en) => ipcRenderer.invoke('system:set-autostart', en),
  exportBackup: (cfg) => ipcRenderer.invoke('system:export-backup', cfg),
  importBackup: () => ipcRenderer.invoke('system:import-backup'),
  createShortcut: () => ipcRenderer.invoke('system:create-shortcut'),
  getPcStats: () => ipcRenderer.invoke('system:get-pc-stats'),
  listAudioSessions: () => ipcRenderer.invoke('audio:list-sessions'),
  setAppVolume: (p) => ipcRenderer.invoke('audio:set-volume', p),
  setAppMute: (p) => ipcRenderer.invoke('audio:set-mute', p),
  // E-Spor Performans & Düşük Gecikme Merkezi
  getTimerResolution: () => ipcRenderer.invoke('esports:get-timer'),
  setTimerLock: (en) => ipcRenderer.invoke('esports:set-timer', en),
  setZeroOverhead: (en) => ipcRenderer.invoke('esports:set-zero-overhead', en),
  runHealthCheck: () => ipcRenderer.invoke('esports:health-check'),
  fixHealthItem: (id) => ipcRenderer.invoke('esports:fix-item', id),
  listHeavyApps: () => ipcRenderer.invoke('esports:list-heavy-apps'),
  closeHeavyApps: (procs) => ipcRenderer.invoke('esports:close-apps', procs),
  scanSystemCaches: () => ipcRenderer.invoke('esports:scan-caches'),
  cleanSystemCaches: (ids) => ipcRenderer.invoke('esports:clean-caches', ids),
  configureHud: (cfg) => ipcRenderer.invoke('hud:configure', cfg),
  getHudConfig: () => ipcRenderer.invoke('hud:get-config'),
  onHudToggled: (cb) => {
    const handler = (_event, enabled) => cb(enabled);
    ipcRenderer.on('hud:toggled', handler);
    return () => ipcRenderer.removeListener('hud:toggled', handler);
  },
});
