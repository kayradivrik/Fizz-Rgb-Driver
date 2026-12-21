import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
} from 'lucide-react';
import {
  AppConfig,
  ControllerState,
  DesktopSettings,
  K617HotkeyBind,
  K617RgbSettings,
  MacroDefinition,
  MouseButtonBind,
  Profile,
  TabId,
} from './types';
import { DEFAULT_CONFIG, DEFAULT_TUNING } from './constants';
import { DEFAULT_K617_BINDS, DEFAULT_K617_RGB, K617_KEYS, encodePerKeyHex, hexToRgb } from './k617Constants';
import { LiveTesterTab } from './components/LiveTesterTab';
import { TuningTab } from './components/TuningTab';
import { RemapTab } from './components/RemapTab';
import { MacroTab } from './components/MacroTab';
import { DesktopTab } from './components/DesktopTab';
import { HardwareTab } from './components/HardwareTab';
import { K617RgbTab } from './components/K617RgbTab';
import { K617KeysTab } from './components/K617KeysTab';
import { MouseTab } from './components/MouseTab';
import { AutomationTab } from './components/AutomationTab';
import { DeviceShowcaseSwiper } from './components/DeviceShowcaseSwiper';
import { useGamepadNav } from './hooks/useGamepadNav';

const NAV_GROUPS: { title: string; items: { id: TabId; label: string; icon: any }[] }[] = [
  {
    title: 'SHOOTER III',
    items: [
      { id: 'tester', label: 'Genel Bakış', icon: Gamepad2 },
      { id: 'tuning', label: 'Stick & Tetik', icon: SlidersHorizontal },
      { id: 'remap', label: 'Tuş Atama', icon: Keyboard },
      { id: 'desktop', label: 'PC Kontrol', icon: Monitor },
    ],
  },
  {
    title: 'REDRAGON K617',
    items: [
      { id: 'k617_rgb', label: 'RGB & Isı Haritası', icon: Sparkles },
      { id: 'k617_keys', label: 'Klavye Makroları', icon: Command },
    ],
  },
  {
    title: 'RAZER VIPER V3',
    items: [{ id: 'mouse', label: 'Fare & Polling', icon: Mouse }],
  },
  {
    title: 'STÜDYO',
    items: [
      { id: 'macros', label: 'Makro Editörü', icon: Layers },
      { id: 'automation', label: 'Otomasyon & Sistem', icon: Workflow },
      { id: 'hardware', label: 'Donanım', icon: Cpu },
    ],
  },
];

const ALL_TABS: TabId[] = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id));

function hydrateConfig(raw: Partial<AppConfig> | null | undefined): AppConfig {
  if (!raw || !raw.profiles || raw.profiles.length === 0) return DEFAULT_CONFIG;
  return {
    activeProfileId: raw.activeProfileId || raw.profiles[0].id,
    profiles: raw.profiles,
    macros: raw.macros && raw.macros.length > 0 ? raw.macros : DEFAULT_CONFIG.macros,
    desktop: raw.desktop ?? DEFAULT_CONFIG.desktop,
    k617Rgb: { ...DEFAULT_K617_RGB, ...(raw.k617Rgb || {}) },
    k617Binds: raw.k617Binds ?? DEFAULT_K617_BINDS,
    mouseBinds: raw.mouseBinds ?? {},
    autoProfileEnabled: raw.autoProfileEnabled ?? DEFAULT_CONFIG.autoProfileEnabled,
    autoProfileRules: raw.autoProfileRules ?? DEFAULT_CONFIG.autoProfileRules,
    osdEnabled: raw.osdEnabled ?? DEFAULT_CONFIG.osdEnabled,
  };
}

export default function App() {
  const [tab, setTab] = useState<TabId>('tester');
  const [state, setState] = useState<ControllerState | null>(null);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(-1);
  const [foregroundExe, setForegroundExe] = useState('');

  // Live Keyboard Heatmap + WPM/APM tracking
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
        if (b.actionType === 5 && b.launchTarget) {
          sendCommand(`LAUNCH ${idx} ${b.launchTarget}`);
        }
      }

      const d = cfg.desktop;
      sendCommand(
        `DESKTOP ${d.enabled ? 1 : 0} ${d.cursorSpeed.toFixed(1)} ${d.scrollSpeed.toFixed(1)} ${d.accel.toFixed(2)} ${d.comboToggle ? 1 : 0}`
      );

      const k = cfg.k617Rgb;
      const [r1, g1, b1] = hexToRgb(k.primaryColor);
      const [r2, g2, b2] = hexToRgb(k.secondaryColor);
      const [r3, g3, b3] = hexToRgb(k.tertiaryColor);
      if (k.mode === 2) {
        sendCommand(`KBD_PERKEY ${encodePerKeyHex(k.perKey)}`);
      }
      sendCommand(`KBD_AUDIO_SENS ${(k.audioSensitivity ?? 1.5).toFixed(2)}`);
      sendCommand(
        `KBD_MODE ${k.mode} ${k.brightness} ${k.speed.toFixed(2)} ${k.direction} ${r1} ${g1} ${b1} ${r2} ${g2} ${b2} ${r3} ${g3} ${b3} ${k.targetFps} ${k.idleMinutes}`
      );

      sendCommand('KBD_CLEAR_BINDS');
      cfg.k617Binds.forEach((kb, idx) => {
        if (!kb.enabled || kb.actionType === 0 || idx >= 32) return;
        const modMask = (kb.modCtrl ? 1 : 0) | (kb.modAlt ? 2 : 0) | (kb.modShift ? 4 : 0);
        sendCommand(
          `KBD_BIND ${idx} ${kb.triggerVk} ${modMask} ${kb.actionType} ${kb.vk1} ${kb.vk2} ${kb.vk3} ${kb.turboHz} ${kb.macroId}`
        );
        if (kb.actionType === 5 && kb.launchTarget) {
          sendCommand(`KBD_LAUNCH ${idx} ${kb.launchTarget}`);
        }
      });

      sendCommand('MOUSE_CLEAR_BINDS');
      for (const [slotKey, mb] of Object.entries(cfg.mouseBinds || {})) {
        const slot = Number(slotKey);
        if (Number.isNaN(slot) || slot < 0 || slot > 2 || mb.actionType === 0) continue;
        sendCommand(`MOUSE_BIND ${slot} ${mb.actionType} ${mb.vk1} ${mb.vk2} ${mb.vk3} ${mb.macroId}`);
        if (mb.actionType === 5 && mb.launchTarget) {
          sendCommand(`MOUSE_LAUNCH ${slot} ${mb.launchTarget}`);
        }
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

  // Periodic WPM / APM decay timer
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      strokeTimesRef.current = strokeTimesRef.current.filter((t) => now - t <= 15000);
      const count15 = strokeTimesRef.current.length;
      const curApm = count15 * 4;
      const curWpm = Math.round((count15 / 5) * 4);
      setApm(curApm);
      setWpm(curWpm);
      setPeakWpm((p) => (curWpm > p ? curWpm : p));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // Subscribe to native engine stream (State, Desktop Toggle, Macro Loops, Foreground Auto-Profile)
  useEffect(() => {
    const unsub = window.shooter3?.onEngineMessage((msg) => {
      if (msg?.type === 'state') {
        setState(msg);
        // Track K617 keystrokes for global Heatmap & WPM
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
        setConfig((prev) => ({
          ...prev,
          desktop: { ...prev.desktop, enabled: en },
        }));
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
      updateConfig((prev) => ({
        ...prev,
        desktop: { ...prev.desktop, enabled: !prev.desktop.enabled },
      }));
    });

    return () => {
      unsub?.();
      unsubTray?.();
    };
  }, [notifyOsd, updateConfig]);

  const handleUpdateProfile = (updated: Profile) => {
    updateConfig((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
    }));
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
    updateConfig((prev) => ({
      ...prev,
      activeProfileId: id,
      profiles: [...prev.profiles, created],
    }));
  };

  const handleDuplicateProfile = (source: Profile) => {
    const id = `profile-${Date.now()}`;
    const copy: Profile = {
      ...JSON.parse(JSON.stringify(source)),
      id,
      name: `${source.name} (Kopya)`,
    };
    updateConfig((prev) => ({
      ...prev,
      activeProfileId: id,
      profiles: [...prev.profiles, copy],
    }));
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

  // GSAP Smooth Tab & Staggered Hardware Panel Choreography
  useEffect(() => {
    if (!configLoaded || !viewWrapRef.current) return;
    const ctx = gsap.context(() => {
      const panels = viewWrapRef.current?.querySelectorAll('.hw-panel');
      if (panels && panels.length > 0) {
        gsap.fromTo(
          panels,
          { y: 12, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.36,
            stagger: 0.042,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    }, viewWrapRef);
    return () => ctx.revert();
  }, [tab, configLoaded]);

  const connected = state?.connected ?? false;
  const kbdFound = state?.kbd?.found ?? false;
  const mouseFound = state?.mouse?.found ?? false;
  const pollingHz = Math.round(state?.polling.hz ?? 0);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0A0A0B] text-[#F4F4F5] overflow-hidden">
      {/* Triple-Device Top Titlebar */}
      <header className="h-11 bg-[#0E0E10] border-b border-white/[0.06] flex items-center justify-between px-4 shrink-0 drag-region">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-[#FF4D2E]" />
          <div className="flex items-baseline gap-2">
            <span className="text-[12px] font-bold tracking-[0.14em] uppercase text-white">GEAR STUDIO</span>
            <span className="hidden md:inline text-[10px] font-mono tracking-wider text-zinc-500">
              SHOOTER III · K617 · VIPER V3
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 no-drag">
          <button
            onClick={() => setTab('tester')}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141417] hover:bg-[#1a1a1f] border border-white/[0.06] text-[11px] cursor-pointer transition"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
            <span className="text-zinc-300 font-medium">WGP13S</span>
            {connected && <span className="font-mono tnum text-zinc-500">{pollingHz}Hz</span>}
          </button>

          <button
            onClick={() => setTab('k617_rgb')}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141417] hover:bg-[#1a1a1f] border border-white/[0.06] text-[11px] cursor-pointer transition"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${kbdFound ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
            <span className="text-zinc-300 font-medium">K617</span>
          </button>

          <button
            onClick={() => setTab('mouse')}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141417] hover:bg-[#1a1a1f] border border-white/[0.06] text-[11px] cursor-pointer transition"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${mouseFound ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
            <span className="text-zinc-300 font-medium">VIPER V3</span>
          </button>

          <button
            onClick={() =>
              updateConfig((prev) => ({
                ...prev,
                desktop: { ...prev.desktop, enabled: !prev.desktop.enabled },
              }))
            }
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer ${
              config.desktop.enabled
                ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-semibold'
                : 'bg-[#141417] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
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

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0">
        {/* Triple-Device Sidebar */}
        <aside className="w-[216px] bg-[#0E0E10] border-r border-white/[0.06] flex flex-col justify-between p-3.5 shrink-0 overflow-y-auto">
          <div className="space-y-4">
            <div>
              <span className="hw-label block px-1 mb-1.5">KOL PROFİLİ</span>
              <div className="relative">
                <select
                  value={activeProfile.id}
                  onChange={(e) => updateConfig((prev) => ({ ...prev, activeProfileId: e.target.value }))}
                  className="w-full appearance-none bg-[#151519] hover:bg-[#1a1a20] border border-white/[0.08] rounded-lg pl-3 pr-8 py-1.5 text-[12px] font-medium text-zinc-100 focus:outline-none focus:border-white/25 cursor-pointer transition"
                >
                  {config.profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <nav className="space-y-3.5">
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="space-y-0.5">
                  <span className="hw-label block px-2 mb-1">{group.title}</span>
                  {group.items.map(({ id, label, icon: Icon }) => {
                    const active = tab === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setTab(id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition cursor-pointer relative ${
                          active
                            ? 'bg-[#1a1a1f] text-white'
                            : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.03]'
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-[#FF4D2E]" />
                        )}
                        <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-zinc-600'}`} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className="pt-3 mt-3 border-t border-white/[0.06] space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-zinc-500">
              <span>WPM / APM</span>
              <span className="font-mono tnum text-zinc-300">
                {wpm} / {apm}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.05]">
              <span className="text-[10px] font-mono text-zinc-600">BACK+START</span>
              <button
                onClick={() => window.shooter3?.quit()}
                className="text-[11px] text-zinc-500 hover:text-white transition cursor-pointer"
              >
                Çıkış
              </button>
            </div>
          </div>
        </aside>

        {/* Scrollable Content */}
        <main ref={mainRef} className="flex-1 overflow-y-auto px-7 py-6 studio-canvas">
          <div ref={viewWrapRef} className="max-w-[1180px] mx-auto">
            {!configLoaded ? (
              <div className="h-64 flex items-center justify-center text-[13px] text-zinc-500">Başlatılıyor...</div>
            ) : (
              <>
                {tab === 'tester' && (
                  <div className="space-y-5">
                    <DeviceShowcaseSwiper
                      state={state}
                      k617Rgb={config.k617Rgb}
                      activeProfileName={activeProfile.name}
                      wpm={wpm}
                      onNavigate={setTab}
                    />
                    <LiveTesterTab state={state} tuning={activeProfile.tuning} sendCommand={sendCommand} />
                  </div>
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
                {tab === 'k617_rgb' && (
                  <K617RgbTab
                    state={state}
                    rgb={config.k617Rgb}
                    onChange={(k617Rgb: K617RgbSettings) => updateConfig((prev) => ({ ...prev, k617Rgb }))}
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
                {tab === 'mouse' && (
                  <MouseTab
                    state={state}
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
                  <HardwareTab state={state} selectedSlot={selectedSlot} onSelectSlot={handleSelectSlot} />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Console Bottom Controller Hint Bar */}
      <footer className="h-8 bg-[#0E0E10] border-t border-white/[0.06] px-4 flex items-center justify-between text-[11px] text-zinc-500 shrink-0">
        <div className="flex items-center gap-4 overflow-hidden">
          {config.desktop.enabled ? (
            <span className="text-[#FF4D2E] font-medium">
              PC Kontrol Modu aktif — Menü navigasyonu duraklatıldı (BACK+START ile kapat)
            </span>
          ) : (
            <>
              <span className="flex items-center gap-1.5 shrink-0">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-zinc-200 font-mono text-[10px]">LB/RB</kbd>
                Sekme
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-zinc-200 font-mono text-[10px]">D-Pad</kbd>
                Gezin
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-zinc-200 font-mono text-[10px]">A</kbd>
                {focusedType === 'select' ? 'Değiştir' : 'Seç'}
              </span>
              {focusedType === 'slider' && (
                <span className="flex items-center gap-1.5 shrink-0 text-zinc-200">
                  <kbd className="px-1.5 py-0.5 rounded bg-[#FF4D2E] text-black font-mono font-bold text-[10px]">← / →</kbd>
                  Değer Ayarla (RT = Hızlı)
                </span>
              )}
              <span className="hidden md:flex items-center gap-1.5 shrink-0">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-zinc-200 font-mono text-[10px]">Sağ Stick</kbd>
                Kaydır
              </span>
              <span className="hidden lg:flex items-center gap-1.5 shrink-0">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-zinc-200 font-mono text-[10px]">Y</kbd>
                Profil
              </span>
              <span className="hidden lg:flex items-center gap-1.5 shrink-0">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-zinc-200 font-mono text-[10px]">B</kbd>
                Geri
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className={`w-1.5 h-1.5 rounded-full ${navActive ? 'bg-[#FF4D2E]' : connected ? 'bg-zinc-600' : 'bg-zinc-800'}`} />
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            {navActive ? 'KOL NAVİGASYONU' : 'HAZIR'}
          </span>
        </div>
      </footer>
    </div>
  );
}
