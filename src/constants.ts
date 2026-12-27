import { AppConfig, ButtonBinding, TuningSettings } from './types';
import { DEFAULT_K617_BINDS, DEFAULT_K617_RGB } from './k617Constants';

export interface ButtonMeta {
  index: number;
  id: string;
  name: string;
  shortName: string;
  mask: number; // 0 for triggers
  group: 'face' | 'dpad' | 'shoulder' | 'system' | 'stick';
}

export const BUTTONS: ButtonMeta[] = [
  { index: 10, id: 'A', name: 'A Tuşu', shortName: 'A', mask: 0x1000, group: 'face' },
  { index: 11, id: 'B', name: 'B Tuşu', shortName: 'B', mask: 0x2000, group: 'face' },
  { index: 12, id: 'X', name: 'X Tuşu', shortName: 'X', mask: 0x4000, group: 'face' },
  { index: 13, id: 'Y', name: 'Y Tuşu', shortName: 'Y', mask: 0x8000, group: 'face' },
  { index: 8, id: 'LB', name: 'LB (Sol Tampon)', shortName: 'LB', mask: 0x0100, group: 'shoulder' },
  { index: 9, id: 'RB', name: 'RB (Sağ Tampon)', shortName: 'RB', mask: 0x0200, group: 'shoulder' },
  { index: 14, id: 'LT', name: 'LT (Sol Tetik)', shortName: 'LT', mask: 0, group: 'shoulder' },
  { index: 15, id: 'RT', name: 'RT (Sağ Tetik)', shortName: 'RT', mask: 0, group: 'shoulder' },
  { index: 0, id: 'DPAD_UP', name: 'D-Pad Yukarı', shortName: '↑', mask: 0x0001, group: 'dpad' },
  { index: 1, id: 'DPAD_DOWN', name: 'D-Pad Aşağı', shortName: '↓', mask: 0x0002, group: 'dpad' },
  { index: 2, id: 'DPAD_LEFT', name: 'D-Pad Sol', shortName: '←', mask: 0x0004, group: 'dpad' },
  { index: 3, id: 'DPAD_RIGHT', name: 'D-Pad Sağ', shortName: '→', mask: 0x0008, group: 'dpad' },
  { index: 6, id: 'L3', name: 'L3 (Sol Stick Basış)', shortName: 'L3', mask: 0x0040, group: 'stick' },
  { index: 7, id: 'R3', name: 'R3 (Sağ Stick Basış)', shortName: 'R3', mask: 0x0080, group: 'stick' },
  { index: 5, id: 'BACK', name: 'Select / Back', shortName: 'BACK', mask: 0x0020, group: 'system' },
  { index: 4, id: 'START', name: 'Start / Menu', shortName: 'START', mask: 0x0010, group: 'system' },
];

export const CURVE_NAMES: Record<number, { name: string; desc: string }> = {
  0: { name: 'Doğrusal (Linear)', desc: '1:1 ham Hall-Effect tepkisi, sıfır filtreleme' },
  1: { name: 'Hassas (Precise)', desc: 'Merkezde ince nişan alma, kenarda hızlı dönüş' },
  2: { name: 'Agresif (Fast)', desc: 'Anında tepki, arcade ve dövüş oyunları için' },
  3: { name: 'S-Eğrisi (FPS)', desc: 'Mikro düzeltmeler için yumuşak başlangıç ve tepe' },
  4: { name: 'Özel Gamma', desc: 'Kendi eğri üssünü (0.3 - 3.5) serbestçe ayarla' },
};

export interface KeyOption {
  vk: number;
  label: string;
  category: 'common' | 'letters' | 'fn' | 'media' | 'mouse';
}

export const KEY_OPTIONS: KeyOption[] = [
  // Common keys
  { vk: 0x20, label: 'Space', category: 'common' },
  { vk: 0x0d, label: 'Enter', category: 'common' },
  { vk: 0x1b, label: 'Esc', category: 'common' },
  { vk: 0x09, label: 'Tab', category: 'common' },
  { vk: 0x10, label: 'Shift', category: 'common' },
  { vk: 0x11, label: 'Ctrl', category: 'common' },
  { vk: 0x12, label: 'Alt', category: 'common' },
  { vk: 0x08, label: 'Backspace', category: 'common' },
  { vk: 0x2e, label: 'Delete', category: 'common' },
  { vk: 0x26, label: 'Ok Yukarı', category: 'common' },
  { vk: 0x28, label: 'Ok Aşağı', category: 'common' },
  { vk: 0x25, label: 'Ok Sol', category: 'common' },
  { vk: 0x27, label: 'Ok Sağ', category: 'common' },
  { vk: 0x2c, label: 'PrintScreen', category: 'common' },
  // Letters & Numbers
  ...'WASDEQRFGCTVXZM1234567890'.split('').map((ch) => ({
    vk: ch.charCodeAt(0),
    label: ch,
    category: 'letters' as const,
  })),
  // Function keys F1-F20 (F13-F20 are ideal conflict-free Discord Push-to-Talk keys!)
  ...Array.from({ length: 20 }, (_, i) => ({
    vk: 0x70 + i,
    label: `F${i + 1}`,
    category: 'fn' as const,
  })),
  { vk: 0x14, label: 'CapsLock', category: 'common' },
  { vk: 0xa3, label: 'Sağ Ctrl', category: 'common' },
  // Media keys
  { vk: 0xb3, label: 'Oynat / Duraklat', category: 'media' },
  { vk: 0xb0, label: 'Sonraki Parça', category: 'media' },
  { vk: 0xb1, label: 'Önceki Parça', category: 'media' },
  { vk: 0xaf, label: 'Ses Aç', category: 'media' },
  { vk: 0xae, label: 'Ses Kıs', category: 'media' },
  { vk: 0xad, label: 'Sesi Kapat (Mute)', category: 'media' },
  { vk: 0xa6, label: 'Tarayıcı Geri', category: 'media' },
  { vk: 0xa7, label: 'Tarayıcı İleri', category: 'media' },
  // Mouse
  { vk: 1, label: 'Sol Tık', category: 'mouse' },
  { vk: 2, label: 'Sağ Tık', category: 'mouse' },
  { vk: 3, label: 'Orta Tık', category: 'mouse' },
  { vk: 4, label: 'Fare Geri (X1)', category: 'mouse' },
  { vk: 5, label: 'Fare İleri (X2)', category: 'mouse' },
];

export const MODIFIER_OPTIONS = [
  { vk: 0, label: 'Yok' },
  { vk: 0x11, label: 'Ctrl' },
  { vk: 0x12, label: 'Alt' },
  { vk: 0x10, label: 'Shift' },
  { vk: 0x5b, label: 'Win' },
];

export const QUICK_LAUNCH_PRESETS = [
  { label: 'Steam Big Picture', target: 'steam://open/bigpicture' },
  { label: 'Spotify', target: 'spotify:' },
  { label: 'Discord', target: 'discord://' },
  { label: 'Görev Yöneticisi', target: 'taskmgr.exe' },
  { label: 'Hesap Makinesi', target: 'calc.exe' },
  { label: 'Not Defteri', target: 'notepad.exe' },
  { label: 'YouTube', target: 'https://www.youtube.com' },
];

export const DEFAULT_TUNING: TuningSettings = {
  lInner: 0.04,
  lOuter: 1.0,
  lCurve: 0,
  lGamma: 1.0,
  lInvX: false,
  lInvY: false,
  rInner: 0.04,
  rOuter: 1.0,
  rCurve: 0,
  rGamma: 1.0,
  rInvX: false,
  rInvY: false,
  ltDead: 0.02,
  ltHair: 0.96,
  rtDead: 0.02,
  rtHair: 0.96,
  swapSticks: false,
  rumbleScale: 1.0,
};

export const EMPTY_BINDING: ButtonBinding = {
  actionType: 0,
  vk1: 0,
  vk2: 0,
  vk3: 0,
  label: 'Varsayılan (Gamepad)',
  turboHz: 0,
  turboToggle: false,
  macroId: -1,
  launchTarget: '',
};

export const DEFAULT_CONFIG: AppConfig = {
  activeProfileId: 'default',
  profiles: [
    {
      id: 'default',
      name: 'Standart (Shooter III)',
      accent: '#06b6d4',
      description: 'Saf 1:1 Hall-Effect tepkisi, sıfır müdahale — oyunlar ve test için.',
      tuning: { ...DEFAULT_TUNING },
      bindings: {},
    },
    {
      id: 'fps-pro',
      name: 'FPS Hassas Nişan',
      accent: '#f97316',
      description: 'Sağ stick S-eğrisi, %3 minimum deadzone ve hızlı saç tetik (Hair-Trigger).',
      tuning: {
        ...DEFAULT_TUNING,
        lInner: 0.05,
        rInner: 0.03,
        rCurve: 3,
        ltDead: 0.01,
        ltHair: 0.45,
        rtDead: 0.01,
        rtHair: 0.40,
        rumbleScale: 0.7,
      },
      bindings: {},
    },
    {
      id: 'racing',
      name: 'Yarış & Simülasyon',
      accent: '#10b981',
      description: 'Sol stick hassas direksiyon eğrisi, tam aralıklı doğrusal gaz/fren tetikleri.',
      tuning: {
        ...DEFAULT_TUNING,
        lInner: 0.02,
        lCurve: 1,
        ltDead: 0.01,
        ltHair: 1.0,
        rtDead: 0.01,
        rtHair: 1.0,
        rumbleScale: 1.0,
      },
      bindings: {},
    },
    {
      id: 'media-shortcuts',
      name: 'Yayın & Kısayol Modu',
      accent: '#a855f7',
      description: 'D-Pad medya/ses kontrolü, Select ile ekran görüntüsü (Win+Shift+S) kısayolları.',
      tuning: { ...DEFAULT_TUNING },
      bindings: {
        0: { actionType: 3, vk1: 0xaf, vk2: 0, vk3: 0, label: 'Ses Aç', turboHz: 0, turboToggle: false, macroId: -1, launchTarget: '' },
        1: { actionType: 3, vk1: 0xae, vk2: 0, vk3: 0, label: 'Ses Kıs', turboHz: 0, turboToggle: false, macroId: -1, launchTarget: '' },
        2: { actionType: 3, vk1: 0xb1, vk2: 0, vk3: 0, label: 'Önceki Parça', turboHz: 0, turboToggle: false, macroId: -1, launchTarget: '' },
        3: { actionType: 3, vk1: 0xb0, vk2: 0, vk3: 0, label: 'Sonraki Parça', turboHz: 0, turboToggle: false, macroId: -1, launchTarget: '' },
        5: { actionType: 1, vk1: 0x53, vk2: 0x10, vk3: 0x5b, label: 'Win + Shift + S', turboHz: 0, turboToggle: false, macroId: -1, launchTarget: '' },
      },
    },
  ],
  macros: [
    {
      id: 0,
      name: 'Hızlı Ekran Görüntüsü (Win+Shift+S)',
      repeatCount: 1,
      steps: [
        { id: 's1', stepType: 1, vk: 0x5b, label: 'Win Bas', delayMs: 25 },
        { id: 's2', stepType: 1, vk: 0x10, label: 'Shift Bas', delayMs: 25 },
        { id: 's3', stepType: 3, vk: 0x53, label: 'S Tıkla', delayMs: 30 },
        { id: 's4', stepType: 2, vk: 0x10, label: 'Shift Bırak', delayMs: 15 },
        { id: 's5', stepType: 2, vk: 0x5b, label: 'Win Bırak', delayMs: 0 },
      ],
    },
    {
      id: 1,
      name: 'Alt + Tab Pencere Değiştir',
      repeatCount: 1,
      toggleLoop: false,
      steps: [
        { id: 'a1', stepType: 1, vk: 0x12, label: 'Alt Bas', delayMs: 30 },
        { id: 'a2', stepType: 3, vk: 0x09, label: 'Tab Tıkla', delayMs: 40 },
        { id: 'a3', stepType: 2, vk: 0x12, label: 'Alt Bırak', delayMs: 0 },
      ],
    },
    {
      id: 2,
      name: 'CS2 / Valorant Quick Switch (AWP/Op)',
      repeatCount: 1,
      toggleLoop: false,
      steps: [
        { id: 'qs1', stepType: 3, vk: 0x33, label: '3 Tıkla', delayMs: 45 },
        { id: 'qs2', stepType: 3, vk: 0x31, label: '1 Tıkla', delayMs: 0 },
      ],
    },
    {
      id: 3,
      name: 'Turbo Sol Tık (Auto-Clicker 40 CPS)',
      repeatCount: 1,
      toggleLoop: true,
      steps: [
        { id: 'ac1', stepType: 4, vk: 1, label: 'Sol Tık', delayMs: 25 },
      ],
    },
    {
      id: 4,
      name: 'BunnyHop Zıplama Döngüsü',
      repeatCount: 1,
      toggleLoop: true,
      steps: [
        { id: 'bh1', stepType: 3, vk: 0x20, label: 'Space Tıkla', delayMs: 32 },
      ],
    },
    {
      id: 5,
      name: 'Hızlı Oyun Sonu Mesajı (GG WP!)',
      repeatCount: 1,
      toggleLoop: false,
      steps: [
        { id: 'gg1', stepType: 3, vk: 0x0d, label: 'Enter Tıkla', delayMs: 30 },
        { id: 'gg2', stepType: 6, vk: 0, label: 'Yaz: GG WP!', delayMs: 20, text: 'GG WP!' },
        { id: 'gg3', stepType: 3, vk: 0x0d, label: 'Enter Tıkla', delayMs: 0 },
      ],
    },
  ],
  desktop: {
    enabled: false,
    cursorSpeed: 950,
    scrollSpeed: 18,
    accel: 1.8,
    comboToggle: true,
  },
  k617Rgb: DEFAULT_K617_RGB,
  k617Binds: DEFAULT_K617_BINDS,
  mouseBinds: {},
  audioRumble: { enabled: false, threshold: 35, strength: 65 },
  activeSceneId: '',
  esports: {
    enabled: false,
    autoOnGame: true,
    lockTimer05: true,
    zeroOverhead: true,
    staticK617InGame: true,
    gameExes: [
      'FortniteClient-Win64-Shipping.exe',
      'cs2.exe',
      'VALORANT-Win64-Shipping.exe',
      'r5apex.exe',
      'RocketLeague.exe',
    ],
    hud: {
      enabled: false,
      corner: 'top-left',
      opacity: 92,
      hotkey: 'Alt+Shift+H',
    },
    stretched: {
      enabled: false,
      targetExe: 'FortniteClient-Win64-Shipping.exe',
      gameWidth: 1440,
      gameHeight: 1080,
      gameHz: 180,
      desktopWidth: 1920,
      desktopHeight: 1080,
      desktopHz: 180,
      windowedFullscreen: true,
      lockIniReadOnly: true,
    },
  },
  autoProfileEnabled: true,
  osdEnabled: true,
  autoProfileRules: [
    {
      id: 'rule_cs2',
      enabled: true,
      exe: 'cs2.exe',
      label: 'Counter-Strike 2',
      gamepadProfileId: 'fps-pro',
      k617ProfileId: 'cs2_competitive',
      k617Mode: -1,
    },
    {
      id: 'rule_valorant',
      enabled: true,
      exe: 'VALORANT-Win64-Shipping.exe',
      label: 'Valorant',
      gamepadProfileId: 'fps-pro',
      k617ProfileId: 'valorant_fps',
      k617Mode: -1,
    },
    {
      id: 'rule_lol',
      enabled: true,
      exe: 'League of Legends.exe',
      label: 'League of Legends',
      gamepadProfileId: '',
      k617ProfileId: 'lol_moba',
      k617Mode: -1,
    },
    {
      id: 'rule_spotify',
      enabled: false,
      exe: 'Spotify.exe',
      label: 'Spotify (Ses Ekolayzer)',
      gamepadProfileId: '',
      k617ProfileId: '',
      k617Mode: 24,
    },
  ],
};

export function evaluateCurve(norm: number, curve: number, gamma: number): number {
  const n = Math.max(0, Math.min(1, norm));
  switch (curve) {
    case 0: return n;
    case 1: return Math.pow(n, 2.2);
    case 2: return Math.pow(n, 0.55);
    case 3: return n * n * (3 - 2 * n);
    case 4: return Math.pow(n, Math.max(0.1, gamma));
    default: return n;
  }
}

export function vkToLabel(vk: number, actionType: number): string {
  if (actionType === 2) {
    const m = KEY_OPTIONS.find((k) => k.category === 'mouse' && k.vk === vk);
    return m ? m.label : `Mouse #${vk}`;
  }
  const found = KEY_OPTIONS.find((k) => k.category !== 'mouse' && k.vk === vk);
  if (found) return found.label;
  const mod = MODIFIER_OPTIONS.find((m) => m.vk === vk);
  if (mod) return mod.label;
  if (vk >= 0x30 && vk <= 0x5a) return String.fromCharCode(vk);
  return `VK 0x${vk.toString(16).toUpperCase()}`;
}
