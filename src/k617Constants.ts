import { K617HotkeyBind, K617RgbSettings } from './types';

export interface K617KeyMeta {
  index: number;
  id: string;
  label: string;
  sub?: string; // 60% FN layer hint
  row: number;
  col: number;
  w: number;
  vk: number;
}

export const K617_KEYS: K617KeyMeta[] = [
  // Row 0 (14)
  { index: 0, id: 'esc', label: 'ESC', sub: '~', row: 0, col: 0, w: 1, vk: 0x1b },
  { index: 1, id: '1', label: '1', sub: 'F1', row: 0, col: 1, w: 1, vk: 0x31 },
  { index: 2, id: '2', label: '2', sub: 'F2', row: 0, col: 2, w: 1, vk: 0x32 },
  { index: 3, id: '3', label: '3', sub: 'F3', row: 0, col: 3, w: 1, vk: 0x33 },
  { index: 4, id: '4', label: '4', sub: 'F4', row: 0, col: 4, w: 1, vk: 0x34 },
  { index: 5, id: '5', label: '5', sub: 'F5', row: 0, col: 5, w: 1, vk: 0x35 },
  { index: 6, id: '6', label: '6', sub: 'F6', row: 0, col: 6, w: 1, vk: 0x36 },
  { index: 7, id: '7', label: '7', sub: 'F7', row: 0, col: 7, w: 1, vk: 0x37 },
  { index: 8, id: '8', label: '8', sub: 'F8', row: 0, col: 8, w: 1, vk: 0x38 },
  { index: 9, id: '9', label: '9', sub: 'F9', row: 0, col: 9, w: 1, vk: 0x39 },
  { index: 10, id: '0', label: '0', sub: 'F10', row: 0, col: 10, w: 1, vk: 0x30 },
  { index: 11, id: 'minus', label: '-', sub: 'F11', row: 0, col: 11, w: 1, vk: 0xbd },
  { index: 12, id: 'equal', label: '=', sub: 'F12', row: 0, col: 12, w: 1, vk: 0xbb },
  { index: 13, id: 'backspace', label: 'BKSP', row: 0, col: 13, w: 2, vk: 0x08 },
  // Row 1 (14)
  { index: 14, id: 'tab', label: 'TAB', row: 1, col: 0, w: 1.5, vk: 0x09 },
  { index: 15, id: 'q', label: 'Q', row: 1, col: 1.5, w: 1, vk: 0x51 },
  { index: 16, id: 'w', label: 'W', sub: '↑', row: 1, col: 2.5, w: 1, vk: 0x57 },
  { index: 17, id: 'e', label: 'E', row: 1, col: 3.5, w: 1, vk: 0x45 },
  { index: 18, id: 'r', label: 'R', row: 1, col: 4.5, w: 1, vk: 0x52 },
  { index: 19, id: 't', label: 'T', row: 1, col: 5.5, w: 1, vk: 0x54 },
  { index: 20, id: 'y', label: 'Y', row: 1, col: 6.5, w: 1, vk: 0x59 },
  { index: 21, id: 'u', label: 'U', sub: 'PRTSC', row: 1, col: 7.5, w: 1, vk: 0x55 },
  { index: 22, id: 'i', label: 'I', sub: 'SCRLK', row: 1, col: 8.5, w: 1, vk: 0x49 },
  { index: 23, id: 'o', label: 'O', sub: 'PAUSE', row: 1, col: 9.5, w: 1, vk: 0x4f },
  { index: 24, id: 'p', label: 'P', row: 1, col: 10.5, w: 1, vk: 0x50 },
  { index: 25, id: 'lbracket', label: '[', sub: 'INS', row: 1, col: 11.5, w: 1, vk: 0xdb },
  { index: 26, id: 'rbracket', label: ']', sub: 'HOME', row: 1, col: 12.5, w: 1, vk: 0xdd },
  { index: 27, id: 'backslash', label: '\\', sub: 'PGUP', row: 1, col: 13.5, w: 1.5, vk: 0xdc },
  // Row 2 (13)
  { index: 28, id: 'caps', label: 'CAPS', row: 2, col: 0, w: 1.75, vk: 0x14 },
  { index: 29, id: 'a', label: 'A', sub: '←', row: 2, col: 1.75, w: 1, vk: 0x41 },
  { index: 30, id: 's', label: 'S', sub: '↓', row: 2, col: 2.75, w: 1, vk: 0x53 },
  { index: 31, id: 'd', label: 'D', sub: '→', row: 2, col: 3.75, w: 1, vk: 0x44 },
  { index: 32, id: 'f', label: 'F', row: 2, col: 4.75, w: 1, vk: 0x46 },
  { index: 33, id: 'g', label: 'G', row: 2, col: 5.75, w: 1, vk: 0x47 },
  { index: 34, id: 'h', label: 'H', row: 2, col: 6.75, w: 1, vk: 0x48 },
  { index: 35, id: 'j', label: 'J', row: 2, col: 7.75, w: 1, vk: 0x4a },
  { index: 36, id: 'k', label: 'K', row: 2, col: 8.75, w: 1, vk: 0x4b },
  { index: 37, id: 'l', label: 'L', row: 2, col: 9.75, w: 1, vk: 0x4c },
  { index: 38, id: 'semicolon', label: ';', sub: 'DEL', row: 2, col: 10.75, w: 1, vk: 0xba },
  { index: 39, id: 'quote', label: "'", sub: 'END', row: 2, col: 11.75, w: 1, vk: 0xde },
  { index: 40, id: 'enter', label: 'ENTER', sub: 'PGDN', row: 2, col: 12.75, w: 2.25, vk: 0x0d },
  // Row 3 (12)
  { index: 41, id: 'lshift', label: 'SHIFT', row: 3, col: 0, w: 2.25, vk: 0xa0 },
  { index: 42, id: 'z', label: 'Z', row: 3, col: 2.25, w: 1, vk: 0x5a },
  { index: 43, id: 'x', label: 'X', row: 3, col: 3.25, w: 1, vk: 0x58 },
  { index: 44, id: 'c', label: 'C', row: 3, col: 4.25, w: 1, vk: 0x43 },
  { index: 45, id: 'v', label: 'V', row: 3, col: 5.25, w: 1, vk: 0x56 },
  { index: 46, id: 'b', label: 'B', row: 3, col: 6.25, w: 1, vk: 0x42 },
  { index: 47, id: 'n', label: 'N', row: 3, col: 7.25, w: 1, vk: 0x4e },
  { index: 48, id: 'm', label: 'M', row: 3, col: 8.25, w: 1, vk: 0x4d },
  { index: 49, id: 'comma', label: ',', row: 3, col: 9.25, w: 1, vk: 0xbc },
  { index: 50, id: 'period', label: '.', row: 3, col: 10.25, w: 1, vk: 0xbe },
  { index: 51, id: 'slash', label: '/', row: 3, col: 11.25, w: 1, vk: 0xbf },
  { index: 52, id: 'rshift', label: 'SHIFT', row: 3, col: 12.25, w: 2.75, vk: 0xa1 },
  // Row 4 (8)
  { index: 53, id: 'lctrl', label: 'CTRL', row: 4, col: 0, w: 1.25, vk: 0xa2 },
  { index: 54, id: 'win', label: 'WIN', row: 4, col: 1.25, w: 1.25, vk: 0x5b },
  { index: 55, id: 'lalt', label: 'ALT', row: 4, col: 2.5, w: 1.25, vk: 0xa4 },
  { index: 56, id: 'space', label: 'SPACE', row: 4, col: 3.75, w: 6.25, vk: 0x20 },
  { index: 57, id: 'ralt', label: 'ALT', row: 4, col: 10, w: 1.25, vk: 0xa5 },
  { index: 58, id: 'fn', label: 'FN', row: 4, col: 11.25, w: 1.25, vk: 0 },
  { index: 59, id: 'menu', label: 'MENU', row: 4, col: 12.5, w: 1.25, vk: 0x5d },
  { index: 60, id: 'rctrl', label: 'CTRL', row: 4, col: 13.75, w: 1.25, vk: 0xa3 },
];

export interface K617EffectMeta {
  id: number;
  key: string;
  name: string;
  group: 'basic' | 'ambient' | 'reactive' | 'sync' | 'special';
}

export const K617_EFFECTS: K617EffectMeta[] = [
  { id: 1, key: 'static', name: 'Sabit Renk', group: 'basic' },
  { id: 2, key: 'per_key', name: 'Tuş Bazlı Boyama', group: 'basic' },
  { id: 23, key: 'off', name: 'Kapalı (Stealth)', group: 'basic' },
  { id: 0, key: 'firmware', name: 'Donanım Modu', group: 'basic' },

  { id: 24, key: 'audio_bars', name: 'Ses Ekolayzer (WASAPI)', group: 'sync' },
  { id: 25, key: 'audio_pulse', name: 'Ses Bass Pulse', group: 'sync' },
  { id: 26, key: 'audio_wave', name: 'Ses Dalgası', group: 'sync' },
  { id: 27, key: 'ambilight', name: 'Ekran Ambilight', group: 'sync' },
  { id: 28, key: 'sys_monitor', name: 'CPU / RAM / GPU Barı', group: 'sync' },
  { id: 22, key: 'controller_sync', name: 'Shooter III Senkron', group: 'sync' },

  { id: 3, key: 'rainbow_wave', name: 'Gökkuşağı Dalga', group: 'ambient' },
  { id: 4, key: 'rainbow_spiral', name: 'Gökkuşağı Spiral', group: 'ambient' },
  { id: 5, key: 'color_cycle', name: 'Spektrum Döngüsü', group: 'ambient' },
  { id: 6, key: 'gradient_sweep', name: '3 Renkli Gradyan', group: 'ambient' },
  { id: 7, key: 'breathing', name: 'Nefes Alma', group: 'ambient' },
  { id: 16, key: 'aurora', name: 'Kuzey Işıkları', group: 'ambient' },
  { id: 17, key: 'ocean_tide', name: 'Okyanus Dalgası', group: 'ambient' },
  { id: 18, key: 'starlight', name: 'Yıldız Işıltısı', group: 'ambient' },
  { id: 21, key: 'lava_lamp', name: 'Lava Lambası', group: 'ambient' },

  { id: 8, key: 'reactive_ripple', name: 'Reaktif Dalga', group: 'reactive' },
  { id: 9, key: 'reactive_single', name: 'Reaktif Tek Tuş', group: 'reactive' },
  { id: 10, key: 'reactive_line', name: 'Reaktif Artı Çizgi', group: 'reactive' },
  { id: 11, key: 'reactive_explosion', name: 'Reaktif Kıvılcım', group: 'reactive' },

  { id: 12, key: 'matrix', name: 'Matrix Yağmuru', group: 'special' },
  { id: 13, key: 'fire', name: 'Ateş / Kor', group: 'special' },
  { id: 14, key: 'cyberpunk_glitch', name: 'Cyberpunk Glitch', group: 'special' },
  { id: 15, key: 'police_lights', name: 'Polis Çakar', group: 'special' },
  { id: 19, key: 'heartbeat', name: 'Kalp Atışı', group: 'special' },
  { id: 20, key: 'radar', name: 'Radar Taraması', group: 'special' },
];

export const K617_FW_EFFECTS = [
  { id: 'fw-static', name: 'FW Sabit Renk' },
  { id: 'fw-rainbow', name: 'FW Gökkuşağı' },
  { id: 'fw-rainbow-blossom', name: 'FW Çiçeklenme' },
  { id: 'fw-sine-wave', name: 'FW Sinüs Dalgası' },
  { id: 'fw-snake', name: 'FW Retro Yılan' },
  { id: 'fw-star-twinkle', name: 'FW Yıldız Parıltısı' },
  { id: 'fw-waterfall', name: 'FW Şelale' },
  { id: 'fw-wheel', name: 'FW Renk Çarkı' },
];

export const K617_COLOR_SWATCHES = [
  '#FF4D2E',
  '#FFFFFF',
  '#FF1E56',
  '#FF9F1C',
  '#FACC15',
  '#22C55E',
  '#00F0FF',
  '#3B82F6',
  '#A855F7',
  '#EC4899',
  '#000000',
];

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [255, 77, 46];
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function encodePerKeyHex(perKey: Record<string, [number, number, number]>): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  let out = '';
  for (const k of K617_KEYS) {
    const rgb = perKey[k.id] ?? [255, 77, 46];
    out += h(rgb[0]) + h(rgb[1]) + h(rgb[2]);
  }
  return out;
}

export const DEFAULT_K617_RGB: K617RgbSettings = {
  mode: 1,
  brightness: 100,
  speed: 1.0,
  direction: 0,
  primaryColor: '#FF4D2E',
  secondaryColor: '#18181E',
  tertiaryColor: '#FFB800',
  targetFps: 35,
  idleMinutes: 0,
  audioSensitivity: 1.5,
  statusCaps: true,
  statusDesk: true,
  statusMacro: true,
  perKey: Object.fromEntries(K617_KEYS.map((k) => [k.id, [255, 77, 46] as [number, number, number]])),
};

export const DEFAULT_K617_BINDS: K617HotkeyBind[] = [
  {
    id: 'kbind_awp',
    enabled: false,
    triggerVk: 0x75, // F6 (Fn+6)
    triggerLabel: 'F6 (Fn+6)',
    modCtrl: false,
    modAlt: false,
    modShift: false,
    actionType: 4,
    vk1: 0,
    vk2: 0,
    vk3: 0,
    label: 'CS2 / Valorant Quick Switch',
    turboHz: 0,
    macroId: 2,
    launchTarget: '',
  },
  {
    id: 'kbind_autoclick',
    enabled: false,
    triggerVk: 0x76, // F7 (Fn+7)
    triggerLabel: 'F7 (Fn+7)',
    modCtrl: false,
    modAlt: false,
    modShift: false,
    actionType: 4,
    vk1: 0,
    vk2: 0,
    vk3: 0,
    label: 'Turbo Sol Tık (40 CPS)',
    turboHz: 0,
    macroId: 3,
    launchTarget: '',
  },
  {
    id: 'kbind_bhop',
    enabled: false,
    triggerVk: 0x77, // F8 (Fn+8)
    triggerLabel: 'F8 (Fn+8)',
    modCtrl: false,
    modAlt: false,
    modShift: false,
    actionType: 4,
    vk1: 0,
    vk2: 0,
    vk3: 0,
    label: 'BunnyHop Döngüsü',
    turboHz: 0,
    macroId: 4,
    launchTarget: '',
  },
  {
    id: 'kbind_ggwp',
    enabled: false,
    triggerVk: 0x78, // F9 (Fn+9)
    triggerLabel: 'F9 (Fn+9)',
    modCtrl: false,
    modAlt: false,
    modShift: false,
    actionType: 4,
    vk1: 0,
    vk2: 0,
    vk3: 0,
    label: 'Hızlı Mesaj (GG WP!)',
    turboHz: 0,
    macroId: 5,
    launchTarget: '',
  },
];
