export interface StickAxes {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  lt: number;
  rt: number;
}

export interface PollingMetrics {
  hz: number;
  peakHz: number;
  avgMs: number;
  minMs: number;
}

export interface RumbleState {
  left: number;
  right: number;
  pattern: number;
}

export interface HardwareInfo {
  found: boolean;
  vid: string;
  pid: string;
  fw: string;
  serial: string;
  product: string;
  vendorHid: boolean;
}

export interface K617HardwareState {
  found: boolean;
  vid: string;
  pid: string;
  fw: string;
  rgbReady: boolean;
  pressedHi: number;
  pressedLo: number;
  audioPeak?: number;
}

export interface MouseTelemetry {
  hz: number;
  peakHz: number;
  avgMs: number;
  minMs: number;
  buttons: number;
  clicks: number;
  lastGapMs: number;
  minGapMs: number;
  dblWarn: number;
  countsX: number;
  countsY: number;
  dist: number;
  wheel: number;
  found: boolean;
  vid: string;
  pid: string;
  fw: string;
  product: string;
}

export interface ControllerState {
  type: 'state';
  connected: boolean;
  slot: number;
  packet: number;
  buttons: number;
  raw: StickAxes;
  proc: StickAxes;
  polling: PollingMetrics;
  rumble: RumbleState;
  desktopMode: boolean;
  hw: HardwareInfo;
  kbd?: K617HardwareState;
  mouse?: MouseTelemetry;
}

export type CurveType = 0 | 1 | 2 | 3 | 4;

export interface TuningSettings {
  lInner: number;
  lOuter: number;
  lCurve: CurveType;
  lGamma: number;
  lInvX: boolean;
  lInvY: boolean;
  rInner: number;
  rOuter: number;
  rCurve: CurveType;
  rGamma: number;
  rInvX: boolean;
  rInvY: boolean;
  ltDead: number;
  ltHair: number;
  rtDead: number;
  rtHair: number;
  swapSticks: boolean;
  rumbleScale: number;
}

export type ActionType = 0 | 1 | 2 | 3 | 4 | 5;

export interface ButtonBinding {
  actionType: ActionType;
  vk1: number;
  vk2: number;
  vk3: number;
  label: string;
  turboHz: number;
  turboToggle: boolean;
  macroId: number;
  launchTarget: string;
}

export interface MacroStep {
  id: string;
  stepType: 1 | 2 | 3 | 4 | 5 | 6;
  vk: number;
  label: string;
  delayMs: number;
  text?: string;
}

export interface MacroDefinition {
  id: number;
  name: string;
  repeatCount: number;
  toggleLoop?: boolean;
  steps: MacroStep[];
}

export interface DesktopSettings {
  enabled: boolean;
  cursorSpeed: number;
  scrollSpeed: number;
  accel: number;
  comboToggle: boolean;
}

export interface K617RgbSettings {
  mode: number; // 0..28
  brightness: number;
  speed: number;
  direction: number;
  primaryColor: string;
  secondaryColor: string;
  tertiaryColor: string;
  targetFps: number;
  idleMinutes: number;
  audioSensitivity: number;
  statusCaps: boolean;
  statusDesk: boolean;
  statusMacro: boolean;
  perKey: Record<string, [number, number, number]>;
}

export interface AudioRumbleSettings {
  enabled: boolean;
  threshold: number; // 5..95
  strength: number; // 10..100
}

export interface PcHardwareStats {
  cpu: { model: string; threads: number; speedMhz: number; loadPct: number; tempC: number | null };
  ram: { totalGb: number; usedGb: number; usedPct: number };
  gpu: {
    name: string;
    tempC: number;
    fanPct: number;
    loadPct: number;
    vramUsedMb: number;
    vramTotalMb: number;
    powerW: number;
    powerLimitW: number;
    coreMhz: number;
    memMhz: number;
    pcieGenCurrent: number;
    pcieGenMax: number;
    pcieWidthCurrent: number;
    pcieWidthMax: number;
  } | null;
  fans: { name: string; rpm: number }[];
  disks: { drive: string; totalGb: number; usedGb: number; freeGb: number; usedPct: number }[];
}

export interface AudioSessionItem {
  pid: number;
  name: string;
  volume: number;
  muted: boolean;
  active: boolean;
}

export interface TimerResolutionState {
  ok: boolean;
  locked: boolean;
  maxMs: number;
  minMs: number;
  currentMs: number;
}

export interface HealthCheckItem {
  id: string;
  title: string;
  status: 'ok' | 'warn' | 'info';
  value: string;
  detail: string;
  fixable: boolean;
}

export interface HealthCheckReport {
  items: HealthCheckItem[];
  timer: TimerResolutionState;
  fortniteRunning: boolean;
  zeroOverhead: boolean;
}

export interface HeavyAppItem {
  proc: string;
  label: string;
  count: number;
  memMb: number;
}

export interface CacheCategoryItem {
  id: string;
  label: string;
  note: string;
  defaultChecked: boolean;
  sizeMb: number;
  files: number;
}

export interface HudSettings {
  enabled: boolean;
  corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  opacity: number;
  hotkey: string;
}

export interface StretchedDisplaySettings {
  enabled: boolean;
  targetExe: string; // e.g. 'FortniteClient-Win64-Shipping.exe'
  gameWidth: number; // 1440
  gameHeight: number; // 1080
  gameHz: number; // 180
  desktopWidth: number; // 1920
  desktopHeight: number; // 1080
  desktopHz: number; // 180
  windowedFullscreen: boolean; // true = Pencereli Tam Ekran
  lockIniReadOnly: boolean;
}

export interface TelemetrySample {
  ts: number;
  gpuTemp: number;
  gpuFan: number;
  gpuPower: number;
  gpuLoad: number;
  cpuLoad: number;
  ramPct: number;
  sysPower: number;
}

export interface EnergyStats {
  ratePerKwh: number;
  liveSystemW: number;
  liveGpuW: number;
  sessionWh: number;
  todayKwh: number;
  todayCost: number;
  monthKwh: number;
  monthCost: number;
  projectedMonthKwh: number;
  projectedMonthCost: number;
}

export interface SmartDiskInfo {
  name: string;
  media: string;
  bus: string;
  health: string;
  sizeGb: number;
  tempC: number | null;
  tempMaxC: number | null;
  wearPct: number | null;
  powerOnHours: number | null;
  readErrors: number;
  writeErrors: number;
}

export interface NetworkMonitorReport {
  adapter: string;
  downMbps: number;
  upMbps: number;
  apps: { name: string; conns: number; ioKbps: number; memMb: number }[];
}

export interface DnsBenchmarkReport {
  adapter: string;
  currentDns: string[];
  providers: {
    id: string;
    name: string;
    primary: string;
    secondary: string;
    note: string;
    avgMs: number | null;
    minMs: number | null;
  }[];
}

export interface StartupItem {
  name: string;
  command: string;
  scope: 'user' | 'system';
  enabled: boolean;
}

export interface EsportsSettings {
  enabled: boolean;
  autoOnGame: boolean;
  lockTimer05: boolean;
  zeroOverhead: boolean;
  staticK617InGame: boolean;
  gameExes: string[];
  hud: HudSettings;
  stretched: StretchedDisplaySettings;
}

export interface K617HotkeyBind {
  id: string;
  enabled: boolean;
  triggerVk: number;
  triggerLabel: string;
  modCtrl: boolean;
  modAlt: boolean;
  modShift: boolean;
  actionType: ActionType;
  vk1: number;
  vk2: number;
  vk3: number;
  label: string;
  turboHz: number;
  macroId: number;
  launchTarget: string;
}

export interface K617ProfileItem {
  id: string;
  file?: string;
  name: string;
  colors: Record<string, [number, number, number]>;
}

export interface MouseButtonBind {
  actionType: 0 | 1 | 3 | 4 | 5 | 6; // 0=default, 1=key/PTT, 3=media, 4=macro, 5=launch, 6=block/disable
  vk1: number;
  vk2: number;
  vk3: number;
  label: string;
  macroId: number;
  launchTarget: string;
}

export interface AutoProfileRule {
  id: string;
  enabled: boolean;
  exe: string; // e.g. "cs2.exe"
  label: string;
  gamepadProfileId: string; // '' = don't change
  k617ProfileId: string; // '' = don't change, or profile id (e.g. 'cs2_competitive')
  k617Mode: number; // -1 = use profile per-key if set, else mode 0..27
}

export interface Profile {
  id: string;
  name: string;
  accent: string;
  description: string;
  tuning: TuningSettings;
  bindings: Record<number, ButtonBinding>;
}

export interface AppConfig {
  activeProfileId: string;
  profiles: Profile[];
  macros: MacroDefinition[];
  desktop: DesktopSettings;
  k617Rgb: K617RgbSettings;
  k617Binds: K617HotkeyBind[];
  mouseBinds: Record<number, MouseButtonBind>;
  audioRumble: AudioRumbleSettings;
  activeSceneId: string;
  esports: EsportsSettings;
  autoProfileEnabled: boolean;
  autoProfileRules: AutoProfileRule[];
  osdEnabled: boolean;
}

export type TabId =
  | 'home'
  | 'esports'
  | 'system_lab'
  | 'zen'
  | 'tester'
  | 'tuning'
  | 'remap'
  | 'desktop'
  | 'k617_rgb'
  | 'k617_heatmap'
  | 'k617_keys'
  | 'mouse'
  | 'mouse_sensor'
  | 'aim_lab'
  | 'mixer'
  | 'macros'
  | 'automation'
  | 'hardware';

declare global {
  interface Window {
    shooter3?: {
      sendCommand: (cmd: string) => Promise<boolean>;
      getState: () => Promise<ControllerState | null>;
      onEngineMessage: (cb: (msg: any) => void) => () => void;
      onTrayToggleDesktop: (cb: () => void) => () => void;
      showOsd: (p: { title: string; subtitle?: string; accent?: string }) => Promise<boolean>;
      loadConfig: () => Promise<AppConfig | null>;
      saveConfig: (data: AppConfig) => Promise<boolean>;
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      hideToTray: () => Promise<void>;
      quit: () => Promise<void>;
      openExternal: (url: string) => Promise<void>;
      listK617Profiles: () => Promise<K617ProfileItem[]>;
      saveK617Profile: (p: { id?: string; name: string; colors: Record<string, [number, number, number]> }) => Promise<{ ok: boolean; id?: string }>;
      deleteK617Profile: (id: string) => Promise<boolean>;
      sendK617Firmware: (p: { effectName: string; color?: [number, number, number]; speed: number; brightness: number }) => Promise<boolean>;
      getAutostart: () => Promise<boolean>;
      setAutostart: (en: boolean) => Promise<boolean>;
      exportBackup: (cfg: AppConfig) => Promise<{ ok: boolean; path?: string }>;
      importBackup: () => Promise<{ ok: boolean; config?: Partial<AppConfig> | null }>;
      createShortcut: () => Promise<{ ok: boolean; path?: string }>;
      getPcStats: () => Promise<PcHardwareStats | null>;
      listAudioSessions: () => Promise<AudioSessionItem[]>;
      setAppVolume: (p: { pid: number; volume: number }) => Promise<boolean>;
      setAppMute: (p: { pid: number; muted: boolean }) => Promise<boolean>;
      getTimerResolution: () => Promise<TimerResolutionState>;
      setTimerLock: (en: boolean) => Promise<TimerResolutionState>;
      setZeroOverhead: (en: boolean) => Promise<boolean>;
      runHealthCheck: () => Promise<HealthCheckReport>;
      fixHealthItem: (id: string) => Promise<{ ok: boolean; error?: string }>;
      listHeavyApps: () => Promise<HeavyAppItem[]>;
      closeHeavyApps: (procs: string[]) => Promise<{ ok: boolean; freedMb: number; closed: string[] }>;
      scanSystemCaches: () => Promise<CacheCategoryItem[]>;
      cleanSystemCaches: (ids: string[]) => Promise<{ ok: boolean; freedMb: number; deletedFiles: number }>;
      configureHud: (cfg: Partial<HudSettings>) => Promise<HudSettings>;
      getHudConfig: () => Promise<HudSettings>;
      onHudToggled: (cb: (enabled: boolean) => void) => () => void;
      openLogs: () => Promise<boolean>;
      getCurrentDisplay: () => Promise<{ ok: boolean; width?: number; height?: number; hz?: number }>;
      listDisplayModes: () => Promise<{ width: number; height: number; hz: number }[]>;
      setDisplayMode: (p: { width: number; height: number; hz?: number; isStretched?: boolean }) => Promise<{ ok: boolean; error?: string; width?: number; height?: number; hz?: number }>;
      restoreDesktopDisplay: (fallback?: { width: number; height: number; hz?: number }) => Promise<{ ok: boolean; error?: string }>;
      applyFortniteStretched: (p: { width: number; height: number; windowedFullscreen: boolean; lockReadOnly: boolean }) => Promise<{ ok: boolean; error?: string; width?: number; height?: number; mode?: number; readOnly?: boolean }>;
      getTelemetryHistory: () => Promise<TelemetrySample[]>;
      getEnergyStats: () => Promise<EnergyStats>;
      setEnergyRate: (rate: number) => Promise<number>;
      resetEnergyStats: () => Promise<boolean>;
      getSmartDisks: () => Promise<SmartDiskInfo[]>;
      getNetworkMonitor: () => Promise<NetworkMonitorReport>;
      killNetApp: (name: string) => Promise<{ ok: boolean; error?: string }>;
      benchmarkDns: () => Promise<DnsBenchmarkReport>;
      setDns: (p: { servers: string[] | 'dhcp' }) => Promise<{ ok: boolean; adapter?: string; error?: string }>;
      listStartupApps: () => Promise<StartupItem[]>;
      toggleStartupApp: (p: { name: string; enable: boolean }) => Promise<{ ok: boolean }>;
      createRestorePoint: () => Promise<{ ok: boolean; description?: string; error?: string }>;
    };
  }
}
