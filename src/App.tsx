import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Gamepad2,
  SlidersHorizontal,
  Keyboard,
  Layers,
  Monitor,
  Cpu,
  Minus,
  Square,
  X,
  ChevronDown,
  Sparkles,
  Command,
  Mouse,
  Workflow,
  Flame,
  Activity,
  LayoutDashboard,
  Volume2,
  Crosshair,
  Zap,
  Moon,
} from 'lucide-react';
import {
  AppConfig,
  AudioRumbleSettings,
  ControllerState,
  DesktopSettings,
  EsportsSettings,
  K617HotkeyBind,
  K617RgbSettings,
  MacroDefinition,
  MouseButtonBind,
  Profile,
  TabId,
} from './types';
import { DEFAULT_CONFIG, DEFAULT_TUNING } from './constants';
import { DEFAULT_K617_BINDS, DEFAULT_K617_RGB, K617_KEYS, encodePerKeyHex, hexToRgb } from './k617Constants';
import { HomeDashboardTab } from './components/HomeDashboardTab';
import { useGamepadNav } from './hooks/useGamepadNav';

const EsportsTab = lazy(() => import('./components/EsportsTab').then((m) => ({ default: m.EsportsTab })));
const SystemLabTab = lazy(() => import('./components/SystemLabTab').then((m) => ({ default: m.SystemLabTab })));
const ZenTab = lazy(() => import('./components/ZenTab').then((m) => ({ default: m.ZenTab })));
const AudioMixerTab = lazy(() => import('./components/AudioMixerTab').then((m) => ({ default: m.AudioMixerTab })));
const AimLabTab = lazy(() => import('./components/AimLabTab').then((m) => ({ default: m.AimLabTab })));
const LiveTesterTab = lazy(() => import('./components/LiveTesterTab').then((m) => ({ default: m.LiveTesterTab })));
const TuningTab = lazy(() => import('./components/TuningTab').then((m) => ({ default: m.TuningTab })));
const RemapTab = lazy(() => import('./components/RemapTab').then((m) => ({ default: m.RemapTab })));
const MacroTab = lazy(() => import('./components/MacroTab').then((m) => ({ default: m.MacroTab })));
const DesktopTab = lazy(() => import('./components/DesktopTab').then((m) => ({ default: m.DesktopTab })));
const HardwareTab = lazy(() => import('./components/HardwareTab').then((m) => ({ default: m.HardwareTab })));
const K617RgbTab = lazy(() => import('./components/K617RgbTab').then((m) => ({ default: m.K617RgbTab })));
const K617KeysTab = lazy(() => import('./components/K617KeysTab').then((m) => ({ default: m.K617KeysTab })));
const MouseTab = lazy(() => import('./components/MouseTab').then((m) => ({ default: m.MouseTab })));
const AutomationTab = lazy(() => import('./components/AutomationTab').then((m) => ({ default: m.AutomationTab })));
const DeviceShowcaseSwiper = lazy(() =>
  import('./components/DeviceShowcaseSwiper').then((m) => ({ default: m.DeviceShowcaseSwiper }))
);

type DeviceSpace = 'home' | 'shooter3' | 'k617' | 'viper' | 'studio';

const SPACE_NAV: Record<DeviceSpace, { id: TabId; label: string; icon: any }[]> = {
  home: [
    { id: 'home', label: 'Sistem & Sahneler', icon: LayoutDashboard },
    { id: 'esports', label: 'E-Spor Merkezi', icon: Zap },
    { id: 'system_lab', label: 'Sistem & Ağ Labı', icon: Activity },
    { id: 'zen', label: 'Kafa Dinleme', icon: Moon },
    { id: 'mixer', label: 'Ses Mikseri', icon: Volume2 },
    { id: 'hardware', label: 'Cihaz Özeti', icon: Cpu },
  ],
  shooter3: [
    { id: 'tester', label: 'Canlı Monitör', icon: Gamepad2 },
    { id: 'tuning', label: 'Stick & Tetik', icon: SlidersHorizontal },
    { id: 'remap', label: 'Tuş Atama', icon: Keyboard },
    { id: 'desktop', label: 'PC Kontrol', icon: Monitor },
  ],
  k617: [
    { id: 'k617_rgb', label: 'Aydınlatma & Profil', icon: Sparkles },
    { id: 'k617_heatmap', label: 'Isı Haritası & WPM', icon: Flame },
    { id: 'k617_keys', label: 'Makro Kısayolları', icon: Command },
  ],
  viper: [
    { id: 'mouse', label: 'Tuşlar & Bas-Konuş', icon: Mouse },
    { id: 'mouse_sensor', label: 'Sensör & DPI Testi', icon: Activity },
    { id: 'aim_lab', label: 'Aim & Refleks Lab', icon: Crosshair },
  ],
  studio: [
    { id: 'macros', label: 'Makro Editörü', icon: Layers },
    { id: 'automation', label: 'Otomasyon & Sistem', icon: Workflow },
  ],
};

const ALL_TABS: TabId[] = Object.values(SPACE_NAV).flatMap((list) => list.map((i) => i.id));

function tabToSpace(tab: TabId): DeviceSpace {
  for (const [sp, items] of Object.entries(SPACE_NAV) as [DeviceSpace, { id: TabId }[]][]) {
    if (items.some((i) => i.id === tab)) return sp;
  }
  return 'home';
}

function hydrateConfig(raw: Partial<AppConfig> | null | undefined): AppConfig {
  if (!raw || !raw.profiles || raw.profiles.length === 0) return DEFAULT_CONFIG;
  return {
    activeProfileId: raw.activeProfileId || raw.profiles[0].id,
    profiles: raw.profiles,
    macros: raw.macros && raw.macros.length > 0 ? raw.macros : DEFAULT_CONFIG.macros,
    desktop: raw.desktop ?? DEFAULT_CONFIG.desktop,
    k617Rgb: {
      ...DEFAULT_K617_RGB,
      ...(raw.k617Rgb || {}),
      statusCaps: raw.k617Rgb?.statusCaps ?? true,
      statusDesk: raw.k617Rgb?.statusDesk ?? true,
      statusMacro: raw.k617Rgb?.statusMacro ?? true,
    },
    k617Binds: raw.k617Binds ?? DEFAULT_K617_BINDS,
    mouseBinds: raw.mouseBinds ?? {},
    autoProfileEnabled: raw.autoProfileEnabled ?? DEFAULT_CONFIG.autoProfileEnabled,
    autoProfileRules: raw.autoProfileRules ?? DEFAULT_CONFIG.autoProfileRules,
    osdEnabled: raw.osdEnabled ?? DEFAULT_CONFIG.osdEnabled,
    audioRumble: raw.audioRumble ?? DEFAULT_CONFIG.audioRumble,
    activeSceneId: raw.activeSceneId ?? '',
    esports: {
      ...DEFAULT_CONFIG.esports,
      ...(raw.esports || {}),
      hud: {
        ...DEFAULT_CONFIG.esports.hud,
        ...(raw.esports?.hud || {}),
      },
      stretched: {
        ...DEFAULT_CONFIG.esports.stretched,
        ...(raw.esports?.stretched || {}),
      },
    },
  };
}

export default function App() {
  const [tab, setTab] = useState<TabId>('home');
  const [state, setState] = useState<ControllerState | null>(null);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(-1);
  const [foregroundExe, setForegroundExe] = useState('');
  const [autoEsportsActive, setAutoEsportsActive] = useState(false);
  const [hwLabel, setHwLabel] = useState<{ gpu: string; cpu: string }>({ gpu: 'PC Donanım', cpu: 'Sistem Hazır' });
  const savedK617ModeRef = useRef<number | null>(null);
  const stretchedActiveRef = useRef(false);

  // Live Keyboard Heatmap + WPM/APM
  const [keyCounts, setKeyCounts] = useState<number[]>(() => Array(61).fill(0));
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [peakWpm, setPeakWpm] = useState(0);
  const [apm, setApm] = useState(0);
  const prevMaskRef = useRef<{ lo: number; hi: number }>({ lo: 0, hi: 0 });
  const strokeTimesRef = useRef<number[]>([]);

  const saveTimer = useRef<number | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const viewWrapRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef<AppConfig>(config);
  configRef.current = config;
  const lastAutoRuleRef = useRef<string>('');

  const activeSpace = tabToSpace(tab);

  const sendCommand = useCallback((cmd: string) => {
    window.shooter3?.sendCommand(cmd);
  }, []);

  const notifyOsd = useCallback((title: string, subtitle?: string, accent?: string) => {
    if (!configRef.current.osdEnabled) return;
    window.shooter3?.showOsd({ title, subtitle, accent });
  }, []);

  const activeProfile = useMemo(
    () => config.profiles.find((p) => p.id === config.activeProfileId) ?? config.profiles[0],
    [config]
  );

  const syncEngine = useCallback(
    (cfg: AppConfig) => {
      const prof = cfg.profiles.find((p) => p.id === cfg.activeProfileId) ?? cfg.profiles[0];
      if (!prof) return;
      const t = prof.tuning;
      sendCommand(
        `TUNING ${t.lInner.toFixed(3)} ${t.lOuter.toFixed(3)} ${t.lCurve} ${t.lGamma.toFixed(2)} ${t.lInvX ? 1 : 0} ${t.lInvY ? 1 : 0} ` +
          `${t.rInner.toFixed(3)} ${t.rOuter.toFixed(3)} ${t.rCurve} ${t.rGamma.toFixed(2)} ${t.rInvX ? 1 : 0} ${t.rInvY ? 1 : 0} ` +
          `${t.ltDead.toFixed(3)} ${t.ltHair.toFixed(3)} ${t.rtDead.toFixed(3)} ${t.rtHair.toFixed(3)} ${t.swapSticks ? 1 : 0} ${t.rumbleScale.toFixed(2)}`
      );

      sendCommand('CLEAR_MACROS');
      for (const m of cfg.macros) {
        sendCommand(`MACRO_START ${m.id} ${m.repeatCount} ${m.toggleLoop ? 1 : 0}`);
        for (const s of m.steps) {
          if (s.stepType === 6 && s.text) {
            sendCommand(`MACRO_TEXT ${m.id} ${s.delayMs} ${s.text.replace(/[\r\n]/g, ' ')}`);
          } else {
            sendCommand(`MACRO_STEP ${m.id} ${s.stepType} ${s.vk} ${s.delayMs}`);
          }
        }
      }

      sendCommand('CLEAR_BINDS');
      for (const [btnKey, b] of Object.entries(prof.bindings)) {
        const idx = Number(btnKey);
        if (Number.isNaN(idx) || b.actionType === 0) continue;
        sendCommand(
          `BIND ${idx} ${b.actionType} ${b.vk1} ${b.vk2} ${b.vk3} ${b.turboHz} ${b.turboToggle ? 1 : 0} ${b.macroId}`
        );
        if (b.actionType === 5 && b.launchTarget) sendCommand(`LAUNCH ${idx} ${b.launchTarget}`);
      }

      const d = cfg.desktop;
      sendCommand(
        `DESKTOP ${d.enabled ? 1 : 0} ${d.cursorSpeed.toFixed(1)} ${d.scrollSpeed.toFixed(1)} ${d.accel.toFixed(2)} ${d.comboToggle ? 1 : 0}`
      );

      const k = cfg.k617Rgb;
      const [r1, g1, b1] = hexToRgb(k.primaryColor);
      const [r2, g2, b2] = hexToRgb(k.secondaryColor);
      const [r3, g3, b3] = hexToRgb(k.tertiaryColor);
      if (k.mode === 2) sendCommand(`KBD_PERKEY ${encodePerKeyHex(k.perKey)}`);
      sendCommand(`KBD_AUDIO_SENS ${(k.audioSensitivity ?? 1.5).toFixed(2)}`);
      sendCommand(
        `KBD_STATUS_LEDS ${k.statusCaps !== false ? 1 : 0} ${k.statusDesk !== false ? 1 : 0} ${k.statusMacro !== false ? 1 : 0}`
      );
      sendCommand(
        `KBD_MODE ${k.mode} ${k.brightness} ${k.speed.toFixed(2)} ${k.direction} ${r1} ${g1} ${b1} ${r2} ${g2} ${b2} ${r3} ${g3} ${b3} ${k.targetFps} ${k.idleMinutes}`
      );

      const ar = cfg.audioRumble ?? DEFAULT_CONFIG.audioRumble;
      sendCommand(`AUDIO_RUMBLE ${ar.enabled ? 1 : 0} ${ar.threshold} ${ar.strength}`);

      sendCommand('KBD_CLEAR_BINDS');
      cfg.k617Binds.forEach((kb, idx) => {
        if (!kb.enabled || kb.actionType === 0 || idx >= 32) return;
        const modMask = (kb.modCtrl ? 1 : 0) | (kb.modAlt ? 2 : 0) | (kb.modShift ? 4 : 0);
        sendCommand(
          `KBD_BIND ${idx} ${kb.triggerVk} ${modMask} ${kb.actionType} ${kb.vk1} ${kb.vk2} ${kb.vk3} ${kb.turboHz} ${kb.macroId}`
        );
        if (kb.actionType === 5 && kb.launchTarget) sendCommand(`KBD_LAUNCH ${idx} ${kb.launchTarget}`);
      });

      sendCommand('MOUSE_CLEAR_BINDS');
      for (const [slotKey, mb] of Object.entries(cfg.mouseBinds || {})) {
        const slot = Number(slotKey);
        if (Number.isNaN(slot) || slot < 0 || slot > 2 || mb.actionType === 0) continue;
        sendCommand(`MOUSE_BIND ${slot} ${mb.actionType} ${mb.vk1} ${mb.vk2} ${mb.vk3} ${mb.macroId}`);
        if (mb.actionType === 5 && mb.launchTarget) sendCommand(`MOUSE_LAUNCH ${slot} ${mb.launchTarget}`);
      }
    },
    [sendCommand]
  );

  const updateConfig = useCallback(
    (updater: (prev: AppConfig) => AppConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        syncEngine(next);
        if (saveTimer.current) window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => {
          window.shooter3?.saveConfig(next);
        }, 250);
        return next;
      });
    },
    [syncEngine]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = await window.shooter3?.loadConfig();
      if (!mounted) return;
      const hydrated = hydrateConfig(loaded);
      setConfig(hydrated);
      syncEngine(hydrated);
      setConfigLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, [syncEngine]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      strokeTimesRef.current = strokeTimesRef.current.filter((t) => now - t <= 15000);
      const count15 = strokeTimesRef.current.length;
      const curWpm = Math.round((count15 / 5) * 4);
      setApm(count15 * 4);
      setWpm(curWpm);
      setPeakWpm((p) => (curWpm > p ? curWpm : p));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const unsub = window.shooter3?.onEngineMessage((msg) => {
      if (msg?.type === 'state') {
        setState(msg);
        if (msg.kbd) {
          const lo = msg.kbd.pressedLo >>> 0;
          const hi = msg.kbd.pressedHi >>> 0;
          const prev = prevMaskRef.current;
          const riseLo = lo & ~prev.lo;
          const riseHi = hi & ~prev.hi;
          prevMaskRef.current = { lo, hi };
          if (riseLo !== 0 || riseHi !== 0) {
            const newlyPressed: number[] = [];
            for (let i = 0; i < 32; i++) if ((riseLo >>> i) & 1) newlyPressed.push(i);
            for (let i = 0; i < 29; i++) if ((riseHi >>> i) & 1) newlyPressed.push(32 + i);
            if (newlyPressed.length > 0) {
              const now = Date.now();
              for (let j = 0; j < newlyPressed.length; j++) strokeTimesRef.current.push(now);
              setTotalKeystrokes((n) => n + newlyPressed.length);
              setKeyCounts((prevCounts) => {
                const next = prevCounts.slice();
                for (const idx of newlyPressed) next[idx] = (next[idx] || 0) + 1;
                return next;
              });
            }
          }
        }
      } else if (msg?.type === 'desktop_toggle') {
        const en = Boolean(msg.enabled);
        setConfig((prev) => ({ ...prev, desktop: { ...prev.desktop, enabled: en } }));
        notifyOsd(
          en ? 'PC Kontrol Modu · AÇIK' : 'PC Kontrol Modu · KAPALI',
          en ? 'Sol Stick = Fare · A/B = Tık' : 'Standart kontrolcü moduna dönüldü',
          en ? '#FF4D2E' : '#71717a'
        );
      } else if (msg?.type === 'macro_loop') {
        const m = configRef.current.macros.find((x) => x.id === msg.id);
        notifyOsd(
          msg.running ? 'Makro Döngüsü · AKTİF' : 'Makro Döngüsü · DURDURULDU',
          m?.name || `Makro #${msg.id}`,
          msg.running ? '#FF4D2E' : '#71717a'
        );
      } else if (msg?.type === 'foreground' && msg.exe) {
        const exe = String(msg.exe);
        setForegroundExe(exe);
        const cfg = configRef.current;
        if (!cfg.autoProfileEnabled) return;
        const rule = cfg.autoProfileRules.find(
          (r) => r.enabled && r.exe && r.exe.toLowerCase() === exe.toLowerCase()
        );
        if (rule && lastAutoRuleRef.current !== rule.id) {
          lastAutoRuleRef.current = rule.id;
          (async () => {
            let loadedPerKey: Record<string, [number, number, number]> | null = null;
            if (rule.k617ProfileId) {
              const list = await window.shooter3?.listK617Profiles();
              const found = list?.find((p) => p.id === rule.k617ProfileId);
              if (found) {
                loadedPerKey = { ...cfg.k617Rgb.perKey };
                for (const k of K617_KEYS) {
                  if (found.colors[k.id]) loadedPerKey[k.id] = found.colors[k.id];
                }
              }
            }
            updateConfig((prev) => ({
              ...prev,
              activeProfileId: rule.gamepadProfileId || prev.activeProfileId,
              k617Rgb: loadedPerKey
                ? { ...prev.k617Rgb, mode: 2, perKey: loadedPerKey }
                : rule.k617Mode >= 0
                  ? { ...prev.k617Rgb, mode: rule.k617Mode }
                  : prev.k617Rgb,
            }));
            notifyOsd(`Otomatik Profil · ${rule.label || rule.exe}`, `${rule.exe} algılandı`, '#34d399');
          })();
        }
      }
    });

    const unsubTray = window.shooter3?.onTrayToggleDesktop(() => {
      updateConfig((prev) => ({ ...prev, desktop: { ...prev.desktop, enabled: !prev.desktop.enabled } }));
    });

    const unsubHud = window.shooter3?.onHudToggled((enabled) => {
      updateConfig((prev) => ({
        ...prev,
        esports: { ...prev.esports, hud: { ...prev.esports.hud, enabled } },
      }));
    });

    return () => {
      unsub?.();
      unsubTray?.();
      unsubHud?.();
    };
  }, [notifyOsd, updateConfig]);

  // Detect configured competitive game foreground for automatic E-Spor Mode
  useEffect(() => {
    if (!configLoaded) return;
    if (!config.esports.autoOnGame || !foregroundExe) {
      setAutoEsportsActive(false);
      return;
    }
    const lower = foregroundExe.toLowerCase();
    const isGame = config.esports.gameExes.some((g) => g.toLowerCase() === lower);
    setAutoEsportsActive(isGame);
  }, [configLoaded, config.esports.autoOnGame, config.esports.gameExes, foregroundExe]);

  // Apply 0.5ms Timer, Zero-Overhead Mode, and static K617 override when E-Spor mode is active
  const esportsEffective = config.esports.enabled || autoEsportsActive;
  useEffect(() => {
    if (!configLoaded) return;
    window.shooter3?.setTimerLock(esportsEffective && config.esports.lockTimer05);
    window.shooter3?.setZeroOverhead(esportsEffective && config.esports.zeroOverhead);

    if (esportsEffective && config.esports.staticK617InGame) {
      const curMode = configRef.current.k617Rgb.mode;
      // Pause animated modes (>2 and !=23) to static mode 1 for 0% USB/CPU load
      if (curMode > 2 && curMode !== 23) {
        if (savedK617ModeRef.current === null) savedK617ModeRef.current = curMode;
        updateConfig((prev) => ({ ...prev, k617Rgb: { ...prev.k617Rgb, mode: 1 } }));
      }
    } else if (!esportsEffective && savedK617ModeRef.current !== null) {
      const restoreMode = savedK617ModeRef.current;
      savedK617ModeRef.current = null;
      updateConfig((prev) => ({ ...prev, k617Rgb: { ...prev.k617Rgb, mode: restoreMode } }));
    }
  }, [
    configLoaded,
    esportsEffective,
    config.esports.lockTimer05,
    config.esports.zeroOverhead,
    config.esports.staticK617InGame,
    updateConfig,
  ]);

  // Sync Mini Performance HUD & Global Hotkey
  useEffect(() => {
    if (!configLoaded) return;
    window.shooter3?.configureHud(config.esports.hud);
  }, [configLoaded, config.esports.hud]);

  // Dynamic PC Hardware Name for Sidebar (No Hardcoded GPU/CPU Strings!)
  useEffect(() => {
    window.shooter3?.getPcStats().then((st) => {
      if (!st) return;
      const gpuShort = st.gpu?.name
        ? st.gpu.name.replace(/^NVIDIA\s+GeForce\s+/i, '').replace(/^AMD\s+Radeon\s+/i, 'Radeon ')
        : 'Sistem GPU';
      const cpuShort = st.cpu?.model
        ? st.cpu.model.replace(/^AMD\s+/i, '').replace(/^Intel\(R\)\s+Core\(TM\)\s+/i, '').replace(/\s+\d+-Core.*$/i, '')
        : 'PC';
      setHwLabel({ gpu: gpuShort, cpu: cpuShort });
    });
  }, []);

  // Auto Stretched Display Mode (e.g., Fortnite 1440x1080 when focused -> Desktop 1920x1080 on Alt-Tab/Exit!)
  useEffect(() => {
    if (!configLoaded) return;
    const st = config.esports.stretched;
    if (!st.enabled) {
      if (stretchedActiveRef.current) {
        stretchedActiveRef.current = false;
        window.shooter3?.restoreDesktopDisplay({
          width: st.desktopWidth,
          height: st.desktopHeight,
          hz: st.desktopHz,
        });
      }
      return;
    }
    const isTarget = Boolean(foregroundExe) && foregroundExe.toLowerCase() === st.targetExe.toLowerCase();
    if (isTarget && !stretchedActiveRef.current) {
      stretchedActiveRef.current = true;
      window.shooter3
        ?.setDisplayMode({ width: st.gameWidth, height: st.gameHeight, hz: st.gameHz, isStretched: true })
        .then((res) => {
          if (res?.ok) {
            notifyOsd(`Stretched Aktif · ${st.gameWidth}×${st.gameHeight}`, `${st.gameHz} Hz · Alt+Tab'da masaüstü 1920×1080`, '#FF4D2E');
          }
        });
    } else if (!isTarget && stretchedActiveRef.current) {
      stretchedActiveRef.current = false;
      window.shooter3?.restoreDesktopDisplay({
        width: st.desktopWidth,
        height: st.desktopHeight,
        hz: st.desktopHz,
      });
    }
  }, [configLoaded, config.esports.stretched, foregroundExe, notifyOsd]);

  // GSAP Clean Subtle Panel Entrance
  useEffect(() => {
    if (!configLoaded || !viewWrapRef.current) return;
    const ctx = gsap.context(() => {
      const panels = viewWrapRef.current?.querySelectorAll('.hw-panel');
      if (panels && panels.length > 0) {
        gsap.fromTo(
          panels,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.3, stagger: 0.035, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
      }
    }, viewWrapRef);
    return () => ctx.revert();
  }, [tab, configLoaded]);

  const handleUpdateProfile = (updated: Profile) => {
    updateConfig((prev) => ({ ...prev, profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)) }));
  };

  const handleCreateProfile = () => {
    const id = `profile-${Date.now()}`;
    const created: Profile = {
      id,
      name: `Profil ${config.profiles.length + 1}`,
      accent: '#FF4D2E',
      description: 'Özel Fantech Shooter III profili',
      tuning: { ...DEFAULT_TUNING },
      bindings: {},
    };
    updateConfig((prev) => ({ ...prev, activeProfileId: id, profiles: [...prev.profiles, created] }));
  };

  const handleDuplicateProfile = (source: Profile) => {
    const id = `profile-${Date.now()}`;
    const copy: Profile = { ...JSON.parse(JSON.stringify(source)), id, name: `${source.name} (Kopya)` };
    updateConfig((prev) => ({ ...prev, activeProfileId: id, profiles: [...prev.profiles, copy] }));
  };

  const handleDeleteProfile = (id: string) => {
    updateConfig((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const remaining = prev.profiles.filter((p) => p.id !== id);
      return { ...prev, activeProfileId: remaining[0].id, profiles: remaining };
    });
  };

  const handleSelectSlot = (slot: number) => {
    setSelectedSlot(slot);
    sendCommand(`SLOT ${slot}`);
  };

  const handleCycleProfile = useCallback(() => {
    updateConfig((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const idx = prev.profiles.findIndex((p) => p.id === prev.activeProfileId);
      const next = prev.profiles[(idx + 1) % prev.profiles.length];
      notifyOsd('Profil Değişti', next.name, '#FF4D2E');
      return { ...prev, activeProfileId: next.id };
    });
  }, [updateConfig, notifyOsd]);

  const handleApplyScene = useCallback(
    async (sceneId: 'gaming' | 'cinema' | 'night' | 'music') => {
      if (sceneId === 'gaming') {
        let cs2PerKey: Record<string, [number, number, number]> | null = null;
        const list = await window.shooter3?.listK617Profiles();
        const found = list?.find((p) => p.id === 'cs2_competitive') || list?.[0];
        if (found) {
          cs2PerKey = { ...configRef.current.k617Rgb.perKey };
          for (const k of K617_KEYS) {
            if (found.colors[k.id]) cs2PerKey[k.id] = found.colors[k.id];
          }
        }
        updateConfig((prev) => ({
          ...prev,
          activeSceneId: 'gaming',
          activeProfileId: prev.profiles.some((p) => p.id === 'fps-pro') ? 'fps-pro' : prev.activeProfileId,
          desktop: { ...prev.desktop, enabled: false },
          osdEnabled: true,
          audioRumble: { ...prev.audioRumble, enabled: false },
          k617Rgb: cs2PerKey
            ? { ...prev.k617Rgb, mode: 2, brightness: 100, perKey: cs2PerKey }
            : { ...prev.k617Rgb, mode: 1, brightness: 100, primaryColor: '#FF4D2E' },
          mouseBinds: {
            ...prev.mouseBinds,
            0: { actionType: 1, vk1: 0x7c, vk2: 0, vk3: 0, label: 'Bas-Konuş (F13)', macroId: -1, launchTarget: '' },
          },
        }));
        window.shooter3?.showOsd({
          title: 'Sahne · Oyun',
          subtitle: 'FPS Pro · CS2 RGB · Viper F13 PTT',
          accent: '#FF4D2E',
        });
      } else if (sceneId === 'cinema') {
        updateConfig((prev) => ({
          ...prev,
          activeSceneId: 'cinema',
          desktop: { ...prev.desktop, enabled: true },
          osdEnabled: true,
          audioRumble: { ...prev.audioRumble, enabled: false },
          k617Rgb: { ...prev.k617Rgb, mode: 27, brightness: 85 },
          mouseBinds: {
            ...prev.mouseBinds,
            0: { actionType: 3, vk1: 0xad, vk2: 0, vk3: 0, label: 'Sesi Kapat', macroId: -1, launchTarget: '' },
          },
        }));
        window.shooter3?.showOsd({
          title: 'Sahne · Film & Koltuk',
          subtitle: 'PC Kontrol · Ekran Ambilight · Medya',
          accent: '#38bdf8',
        });
      } else if (sceneId === 'music') {
        updateConfig((prev) => ({
          ...prev,
          activeSceneId: 'music',
          desktop: { ...prev.desktop, enabled: true },
          osdEnabled: true,
          audioRumble: { ...prev.audioRumble, enabled: true },
          k617Rgb: { ...prev.k617Rgb, mode: 24, brightness: 100 },
        }));
        window.shooter3?.showOsd({
          title: 'Sahne · Müzik & Ritm',
          subtitle: 'WASAPI Ekolayzer · Bas-Haptik Aktif',
          accent: '#34d399',
        });
      } else if (sceneId === 'night') {
        sendCommand('PATTERN stop');
        updateConfig((prev) => ({
          ...prev,
          activeSceneId: 'night',
          desktop: { ...prev.desktop, enabled: false },
          osdEnabled: false,
          audioRumble: { ...prev.audioRumble, enabled: false },
          k617Rgb: { ...prev.k617Rgb, mode: 1, brightness: 15, primaryColor: '#FF4D2E' },
        }));
      }
    },
    [sendCommand, updateConfig]
  );

  const { navActive, focusedType } = useGamepadNav({
    state,
    enabled: !config.desktop.enabled,
    tabs: ALL_TABS,
    activeTab: tab,
    onChangeTab: setTab,
    onCycleProfile: handleCycleProfile,
    onStopRumble: () => sendCommand('PATTERN stop'),
    containerRef: mainRef,
  });

  const connected = state?.connected ?? false;
  const kbdFound = state?.kbd?.found ?? false;
  const mouseFound = state?.mouse?.found ?? false;

  const TOP_SPACES: { id: DeviceSpace; label: string; firstTab: TabId; online: boolean; showDot?: boolean }[] = [
    { id: 'home', label: 'Ana Menü', firstTab: 'home', online: true, showDot: false },
    { id: 'shooter3', label: 'Shooter III', firstTab: 'tester', online: connected, showDot: true },
    { id: 'k617', label: 'K617 Fizz', firstTab: 'k617_rgb', online: kbdFound, showDot: true },
    { id: 'viper', label: 'Viper V3', firstTab: 'mouse', online: mouseFound, showDot: true },
    { id: 'studio', label: 'Stüdyo', firstTab: 'macros', online: true, showDot: false },
  ];

  const currentNavItems = SPACE_NAV[activeSpace];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#09090b] text-[#F4F4F5] overflow-hidden">
      {/* Ultra-Clean Top Chrome with Centered 4-Space Hardware Dock */}
      <header className="h-12 bg-[#0c0c0e] border-b border-white/[0.06] grid grid-cols-3 items-center px-4 shrink-0 drag-region">
        {/* Left: Quiet Wordmark */}
        <div className="flex items-center gap-2.5">
          <span className="text-[12px] font-bold tracking-[0.16em] uppercase text-zinc-100">GEAR STUDIO</span>
        </div>

        {/* Center: Clean 4-Device Switcher */}
        <div className="flex items-center justify-center no-drag">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#070709] border border-white/[0.06] gap-0.5">
            {TOP_SPACES.map((sp) => {
              const active = activeSpace === sp.id;
              return (
                <button
                  key={sp.id}
                  onClick={() => setTab(sp.firstTab)}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[12px] font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#1c1c22] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {sp.showDot && (
                    <span className={`w-1.5 h-1.5 rounded-full ${sp.online ? 'bg-emerald-400' : 'bg-zinc-700'}`} />
                  )}
                  <span>{sp.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: PC Mode + Window Controls */}
        <div className="flex items-center justify-end gap-2 no-drag">
          <button
            onClick={() =>
              updateConfig((prev) => ({ ...prev, desktop: { ...prev.desktop, enabled: !prev.desktop.enabled } }))
            }
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              config.desktop.enabled
                ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-semibold'
                : 'bg-transparent border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/15'
            }`}
          >
            PC Modu
          </button>

          <div className="flex items-center ml-1 border-l border-white/[0.06] pl-2 gap-0.5">
            <button
              onClick={() => window.shooter3?.minimize()}
              title="Küçült"
              className="p-1.5 rounded hover:bg-white/[0.06] text-zinc-500 hover:text-zinc-100 transition cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => window.shooter3?.maximize()}
              title="Ekranı Kapla"
              className="p-1.5 rounded hover:bg-white/[0.06] text-zinc-500 hover:text-zinc-100 transition cursor-pointer"
            >
              <Square className="w-3 h-3" />
            </button>
            <button
              onClick={() => window.shooter3?.hideToTray()}
              title="Tepsiye Küçült"
              className="p-1.5 rounded hover:bg-[#FF4D2E] text-zinc-500 hover:text-black transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex flex-1 min-h-0">
        {/* Calm Contextual Left Rail (Only 2-4 items for active device!) */}
        <aside className="w-[208px] bg-[#0c0c0e] border-r border-white/[0.06] flex flex-col justify-between p-4 shrink-0">
          <div className="space-y-5">
            {/* Active Device Miniature Card */}
            <div className="rounded-xl bg-[#111114] border border-white/[0.06] p-3">
              {activeSpace === 'home' && (
                <div className="flex items-center gap-3">
                  <img src="./assets/rtx-3060ti.png" alt={hwLabel.gpu} className="w-11 h-11 object-contain shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-white truncate">{hwLabel.gpu}</div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5 truncate">{hwLabel.cpu}</div>
                  </div>
                </div>
              )}
              {activeSpace === 'shooter3' && (
                <div className="flex items-center gap-3">
                  <img src="./assets/fantech-shooter3.png" alt="Shooter III" className="w-11 h-11 object-contain shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-white truncate">Shooter III</div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                      {connected ? `2.4GHz · ${state?.hw.fw || 'XInput'}` : 'Bağlı Değil'}
                    </div>
                  </div>
                </div>
              )}
              {activeSpace === 'k617' && (
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-lg bg-[#09090b] border border-white/[0.08] flex items-center justify-center shrink-0"
                    style={{ boxShadow: `inset 0 -2px 0 ${config.k617Rgb.primaryColor}` }}
                  >
                    <Keyboard className="w-5 h-5 text-zinc-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-white truncate">K617 Fizz</div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                      {kbdFound ? `USB · ${state?.kbd?.fw}` : 'Bekleniyor'}
                    </div>
                  </div>
                </div>
              )}
              {activeSpace === 'viper' && (
                <div className="flex items-center gap-3">
                  <img src="./assets/viper-v3-hyperspeed.png" alt="Viper V3" className="w-11 h-11 object-contain shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-white truncate">Viper V3</div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                      {mouseFound ? `HyperSpeed · ${state?.mouse?.fw}` : 'Raw Input'}
                    </div>
                  </div>
                </div>
              )}
              {activeSpace === 'studio' && (
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#09090b] border border-white/[0.08] flex items-center justify-center shrink-0">
                    <Cpu className="w-5 h-5 text-zinc-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-white truncate">Gear Studio</div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5">3 Cihaz · 1000Hz</div>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Picker (Contextual for Shooter III) */}
            {activeSpace === 'shooter3' && (
              <div>
                <span className="hw-label block px-1 mb-1.5">AKTİF PROFİL</span>
                <div className="relative">
                  <select
                    value={activeProfile.id}
                    onChange={(e) => updateConfig((prev) => ({ ...prev, activeProfileId: e.target.value }))}
                    className="w-full appearance-none bg-[#111114] hover:bg-[#17171c] border border-white/[0.08] rounded-lg pl-3 pr-8 py-2 text-[12px] font-medium text-zinc-100 focus:outline-none focus:border-white/25 cursor-pointer transition"
                  >
                    {config.profiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            )}

            {/* Calm Contextual Navigation (2-4 items max!) */}
            <nav className="space-y-1">
              {currentNavItems.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition cursor-pointer relative ${
                      active
                        ? 'bg-[#17171c] text-white'
                        : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.03]'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-full bg-[#FF4D2E]" />
                    )}
                    <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-zinc-600'}`} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pt-3 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-zinc-600">
            <span className="font-mono">v6.0</span>
            <button onClick={() => window.shooter3?.quit()} className="hover:text-zinc-200 transition cursor-pointer">
              Çıkış
            </button>
          </div>
        </aside>

        {/* Spacious Main Canvas */}
        <main ref={mainRef} className="flex-1 overflow-y-auto px-8 py-7 studio-canvas">
          <div ref={viewWrapRef} className="max-w-[1120px] mx-auto">
            {!configLoaded ? (
              <div className="h-64 flex items-center justify-center text-[13px] text-zinc-500">Başlatılıyor...</div>
            ) : (
              <Suspense
                fallback={
                  <div className="h-64 flex items-center justify-center text-[12px] font-mono text-zinc-500">
                    Modül yükleniyor...
                  </div>
                }
              >
                {tab === 'home' && (
                  <HomeDashboardTab
                    state={state}
                    config={config}
                    onApplyScene={handleApplyScene}
                    onNavigate={setTab}
                  />
                )}
                {tab === 'esports' && (
                  <EsportsTab
                    esports={config.esports}
                    foregroundExe={foregroundExe}
                    autoEsportsActive={autoEsportsActive}
                    onChangeEsports={(esports: EsportsSettings) => updateConfig((prev) => ({ ...prev, esports }))}
                    onToggleMasterEsports={(enabled) => {
                      updateConfig((prev) => ({ ...prev, esports: { ...prev.esports, enabled } }));
                      notifyOsd(
                        enabled ? 'E-Spor Modu · AKTİF' : 'E-Spor Modu · KAPALI',
                        enabled ? '0.5 ms Zamanlayıcı · Sıfır Yük Modu' : 'Standart çalışma moduna dönüldü',
                        enabled ? '#34d399' : '#71717a'
                      );
                    }}
                  />
                )}
                {tab === 'system_lab' && <SystemLabTab />}
                {tab === 'zen' && (
                  <ZenTab
                    k617Rgb={config.k617Rgb}
                    onChangeK617Rgb={(k617Rgb: K617RgbSettings) => updateConfig((prev) => ({ ...prev, k617Rgb }))}
                    sendCommand={sendCommand}
                  />
                )}
                {tab === 'mixer' && <AudioMixerTab />}
                {tab === 'aim_lab' && <AimLabTab state={state} />}
                {tab === 'tester' && (
                  <LiveTesterTab
                    state={state}
                    tuning={activeProfile.tuning}
                    audioRumble={config.audioRumble}
                    onChangeAudioRumble={(audioRumble: AudioRumbleSettings) =>
                      updateConfig((prev) => ({ ...prev, audioRumble }))
                    }
                    sendCommand={sendCommand}
                  />
                )}
                {tab === 'tuning' && (
                  <TuningTab
                    state={state}
                    tuning={activeProfile.tuning}
                    onChange={(tuning) => handleUpdateProfile({ ...activeProfile, tuning })}
                  />
                )}
                {tab === 'remap' && (
                  <RemapTab
                    state={state}
                    profiles={config.profiles}
                    activeProfile={activeProfile}
                    macros={config.macros}
                    onSelectProfile={(id) => updateConfig((prev) => ({ ...prev, activeProfileId: id }))}
                    onUpdateProfile={handleUpdateProfile}
                    onCreateProfile={handleCreateProfile}
                    onDuplicateProfile={handleDuplicateProfile}
                    onDeleteProfile={handleDeleteProfile}
                  />
                )}
                {tab === 'desktop' && (
                  <DesktopTab
                    desktop={config.desktop}
                    onChange={(desktop: DesktopSettings) => updateConfig((prev) => ({ ...prev, desktop }))}
                    onOpenQuickLaunch={(target) => window.shooter3?.openExternal(target)}
                  />
                )}
                {(tab === 'k617_rgb' || tab === 'k617_heatmap') && (
                  <K617RgbTab
                    state={state}
                    rgb={config.k617Rgb}
                    onChange={(k617Rgb: K617RgbSettings) => updateConfig((prev) => ({ ...prev, k617Rgb }))}
                    viewMode={tab === 'k617_heatmap' ? 'heatmap' : 'rgb'}
                    keyCounts={keyCounts}
                    totalKeystrokes={totalKeystrokes}
                    wpm={wpm}
                    peakWpm={peakWpm}
                    apm={apm}
                    onResetHeatmap={() => {
                      setKeyCounts(Array(61).fill(0));
                      setTotalKeystrokes(0);
                      setPeakWpm(0);
                      strokeTimesRef.current = [];
                    }}
                  />
                )}
                {tab === 'k617_keys' && (
                  <K617KeysTab
                    state={state}
                    binds={config.k617Binds}
                    macros={config.macros}
                    onChangeBinds={(k617Binds: K617HotkeyBind[]) => updateConfig((prev) => ({ ...prev, k617Binds }))}
                    onTestMacro={(macroId) => sendCommand(`RUN_MACRO ${macroId}`)}
                    onStopAllMacros={() => sendCommand('STOP_MACROS')}
                  />
                )}
                {(tab === 'mouse' || tab === 'mouse_sensor') && (
                  <MouseTab
                    state={state}
                    viewMode={tab === 'mouse_sensor' ? 'sensor' : 'remap'}
                    mouseBinds={config.mouseBinds}
                    macros={config.macros}
                    onChangeMouseBinds={(mouseBinds: Record<number, MouseButtonBind>) =>
                      updateConfig((prev) => ({ ...prev, mouseBinds }))
                    }
                    onResetMouse={() => sendCommand('RESET_MOUSE')}
                  />
                )}
                {tab === 'macros' && (
                  <MacroTab
                    macros={config.macros}
                    onChangeMacros={(macros: MacroDefinition[]) => updateConfig((prev) => ({ ...prev, macros }))}
                    onTestMacro={(macroId) => sendCommand(`RUN_MACRO ${macroId}`)}
                    onStopAllMacros={() => sendCommand('STOP_MACROS')}
                  />
                )}
                {tab === 'automation' && (
                  <AutomationTab
                    config={config}
                    foregroundExe={foregroundExe}
                    onUpdateConfig={updateConfig}
                    onImportConfig={(imported) => updateConfig(() => hydrateConfig(imported))}
                    onTestOsd={() =>
                      window.shooter3?.showOsd({
                        title: 'Gear Studio OSD · Aktif',
                        subtitle: 'Shooter III · Redragon K617 · Viper V3',
                        accent: '#FF4D2E',
                      })
                    }
                  />
                )}
                {tab === 'hardware' && (
                  <div className="space-y-6">
                    <DeviceShowcaseSwiper
                      state={state}
                      k617Rgb={config.k617Rgb}
                      activeProfileName={activeProfile.name}
                      wpm={wpm}
                      onNavigate={setTab}
                    />
                    <HardwareTab state={state} selectedSlot={selectedSlot} onSelectSlot={handleSelectSlot} />
                  </div>
                )}
              </Suspense>
            )}
          </div>
        </main>
      </div>

      {/* Ultra-Quiet Bottom Status Bar */}
      <footer className="h-7 bg-[#0c0c0e] border-t border-white/[0.05] px-4 flex items-center justify-between text-[11px] shrink-0">
        <div
          className={`flex items-center gap-3.5 transition-opacity duration-200 ${
            navActive ? 'opacity-100 text-zinc-300' : 'opacity-55 text-zinc-500'
          }`}
        >
          {config.desktop.enabled ? (
            <span className="text-[#FF4D2E] font-medium">PC Kontrol Modu aktif · BACK+START ile kapat</span>
          ) : (
            <>
              <span className="flex items-center gap-1">
                <kbd className="px-1 py-0.5 rounded bg-white/[0.06] font-mono text-[9.5px] text-zinc-300">LB/RB</kbd>
                Sekme
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1 py-0.5 rounded bg-white/[0.06] font-mono text-[9.5px] text-zinc-300">D-Pad</kbd>
                Gezin
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1 py-0.5 rounded bg-white/[0.06] font-mono text-[9.5px] text-zinc-300">A</kbd>
                Seç
              </span>
              {focusedType === 'slider' && (
                <span className="text-white">
                  <kbd className="px-1 py-0.5 rounded bg-[#FF4D2E] text-black font-mono font-bold text-[9.5px] mr-1">←/→</kbd>
                  Değer
                </span>
              )}
              <span className="hidden md:flex items-center gap-1">
                <kbd className="px-1 py-0.5 rounded bg-white/[0.06] font-mono text-[9.5px] text-zinc-300">Y</kbd>
                Profil
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-[10.5px] font-mono tnum text-zinc-500">
          <span>{wpm} WPM</span>
          <span className="text-zinc-700">·</span>
          <span>1000 Hz</span>
        </div>
      </footer>
    </div>
  );
}
