import React, { useEffect, useState } from 'react';
import { RotateCcw, Ruler, AlertTriangle, CheckCircle2, Mic, ShieldBan } from 'lucide-react';
import { ControllerState, MacroDefinition, MouseButtonBind } from '../types';
import { KEY_OPTIONS, MODIFIER_OPTIONS, QUICK_LAUNCH_PRESETS, vkToLabel } from '../constants';

interface Props {
  state: ControllerState | null;
  mouseBinds: Record<number, MouseButtonBind>;
  macros: MacroDefinition[];
  onChangeMouseBinds: (next: Record<number, MouseButtonBind>) => void;
  onResetMouse: () => void;
}

const EMPTY_MOUSE_BIND: MouseButtonBind = {
  actionType: 0,
  vk1: 0,
  vk2: 0,
  vk3: 0,
  label: 'Varsayılan (Tarayıcı Geri/İleri)',
  macroId: -1,
  launchTarget: '',
};

const REMAP_SLOTS = [
  { slot: 0, code: 'X1', name: 'Arka Yan Tuş (Back)', defaultDesc: 'Varsayılan (Tarayıcı Geri)' },
  { slot: 1, code: 'X2', name: 'Ön Yan Tuş (Forward)', defaultDesc: 'Varsayılan (Tarayıcı İleri)' },
  { slot: 2, code: 'MMB', name: 'Orta Tekerlek Tıkı', defaultDesc: 'Varsayılan (Orta Tık)' },
];

export const MouseTab: React.FC<Props> = ({
  state,
  mouseBinds,
  macros,
  onChangeMouseBinds,
  onResetMouse,
}) => {
  const m = state?.mouse;
  const [selectedSlot, setSelectedSlot] = useState<number>(0); // Default X1 (Back side button)
  const [hzHistory, setHzHistory] = useState<number[]>(() => Array(60).fill(0));
  const [targetCm, setTargetCm] = useState<number>(10);
  const [nominalDpi, setNominalDpi] = useState<number>(800);
  const [measuringDpi, setMeasuringDpi] = useState(false);
  const [startCountsX, setStartCountsX] = useState(0);
  const [measuredDpi, setMeasuredDpi] = useState<number | null>(null);

  useEffect(() => {
    const hz = m?.hz ?? 0;
    setHzHistory((prev) => [...prev.slice(1), hz]);
  }, [m?.hz, m?.dist]);

  const btns = m?.buttons ?? 0;
  const lmb = (btns & 1) !== 0;
  const rmb = (btns & 2) !== 0;
  const mmb = (btns & 4) !== 0;
  const x1 = (btns & 8) !== 0;
  const x2 = (btns & 16) !== 0;

  const hz = m?.hz ?? 0;
  const peakHz = m?.peakHz ?? 0;
  const avgMs = m?.avgMs ?? 0;
  const minMs = m?.minMs ?? 0;

  const maxChartHz = Math.max(1000, peakHz > 1200 ? 4000 : 1000);
  const sparkPath = hzHistory
    .map((v, i) => {
      const x = (i / (hzHistory.length - 1)) * 340;
      const y = 60 - (Math.min(v, maxChartHz) / maxChartHz) * 52;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const currentBind: MouseButtonBind = mouseBinds[selectedSlot] ?? { ...EMPTY_MOUSE_BIND };
  const selectedSlotMeta = REMAP_SLOTS.find((s) => s.slot === selectedSlot) ?? REMAP_SLOTS[0];

  const saveBind = (next: MouseButtonBind) => {
    const updated = { ...mouseBinds };
    if (next.actionType === 0) delete updated[selectedSlot];
    else updated[selectedSlot] = next;
    onChangeMouseBinds(updated);
  };

  const buildKeyLabel = (vk1: number, vk2: number, vk3: number) => {
    const parts: string[] = [];
    if (vk3 > 0) parts.push(vkToLabel(vk3, 1));
    if (vk2 > 0) parts.push(vkToLabel(vk2, 1));
    if (vk1 > 0) parts.push(vkToLabel(vk1, 1));
    return parts.join(' + ') || 'Tuş Seç';
  };

  const toggleDpiMeasure = () => {
    if (!measuringDpi) {
      setStartCountsX(m?.countsX ?? 0);
      setMeasuredDpi(null);
      setMeasuringDpi(true);
    } else {
      const delta = Math.abs((m?.countsX ?? 0) - startCountsX);
      const inches = Math.max(0.5, targetCm) / 2.54;
      setMeasuredDpi(Math.round(delta / inches));
      setMeasuringDpi(false);
    }
  };

  const liveDeltaCounts = measuringDpi ? Math.abs((m?.countsX ?? 0) - startCountsX) : 0;
  const deviationPct =
    measuredDpi !== null && nominalDpi > 0 ? ((measuredDpi - nominalDpi) / nominalDpi) * 100 : null;

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="hw-label block">RAZER VIPER V3 HYPERSPEED · TUŞ ATAMA & TELEMETRİ</span>
          <div className="flex items-center gap-2.5 mt-0.5">
            <h2 className="text-lg font-semibold tracking-tight text-white">
              {m?.found && m.product ? m.product : 'Razer Viper V3 HyperSpeed'}
            </h2>
            <span className="flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded bg-[#141417] border border-white/[0.07] text-zinc-400">
              <span className={`w-1.5 h-1.5 rounded-full ${m?.found ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
              {m?.found ? `0x${m.vid}:0x${m.pid} · ${m.fw}` : 'Raw Input Aktif'}
            </span>
          </div>
        </div>

        <button
          onClick={() => {
            onResetMouse();
            setHzHistory(Array(60).fill(0));
            setMeasuredDpi(null);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] border border-white/[0.08] hover:border-white/20 text-zinc-300 text-[12px] cursor-pointer transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          İstatistikleri Sıfırla
        </button>
      </div>

      {/* Top Row: Real Razer Viper V3 Photo + Interactive Side-Button Remapper */}
      <div className="grid grid-cols-12 gap-5">
        {/* Left 5 cols: Official Real Razer Viper V3 HyperSpeed Photo with Live Interactive Pins */}
        <div className="col-span-12 lg:col-span-5 hw-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="hw-label">GERÇEK VIPER V3 · ATAMAK İÇİN TUŞA TIKLA</span>
            <span className="text-[11px] font-mono tnum text-zinc-500">{m?.clicks ?? 0} tık</span>
          </div>

          {/* Interactive Real Product Stage */}
          <div className="relative mx-auto w-full max-w-[330px] aspect-square flex items-center justify-center my-1">
            {/* Subtle ambient halo behind the mouse */}
            <div className="pointer-events-none absolute inset-10 rounded-full bg-radial from-white/[0.06] via-transparent to-transparent blur-xl" />

            <img
              src="./assets/viper-v3-hyperspeed.png"
              alt="Razer Viper V3 HyperSpeed"
              draggable={false}
              className="w-[86%] h-[86%] object-contain select-none drop-shadow-[0_24px_34px_rgba(0,0,0,0.85)]"
            />

            {/* Live LMB Press Indicator */}
            <div
              className={`pointer-events-none absolute left-[41%] top-[27%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border transition-all duration-75 ${
                lmb
                  ? 'bg-[#FF4D2E]/80 border-white scale-110 shadow-[0_0_16px_#FF4D2E]'
                  : 'bg-black/35 border-white/20'
              }`}
            />

            {/* Live RMB Press Indicator */}
            <div
              className={`pointer-events-none absolute left-[59%] top-[27%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border transition-all duration-75 ${
                rmb
                  ? 'bg-[#FF4D2E]/80 border-white scale-110 shadow-[0_0_16px_#FF4D2E]'
                  : 'bg-black/35 border-white/20'
              }`}
            />

            {/* Clickable MMB (Scroll) Callout */}
            <button
              type="button"
              onClick={() => setSelectedSlot(2)}
              className={`absolute right-[4%] top-[24%] flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                selectedSlot === 2
                  ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-bold shadow-[0_0_14px_rgba(255,77,46,0.45)]'
                  : mmb
                    ? 'bg-white text-black border-white font-bold'
                    : mouseBinds[2]
                      ? 'bg-[#1f1f26] border-[#FF4D2E]/60 text-white'
                      : 'bg-[#0c0c0f]/90 border-white/15 text-zinc-300 hover:border-white/35'
              }`}
            >
              <span>MMB</span>
            </button>

            {/* Clickable X2 (Front Side Button) Callout */}
            <button
              type="button"
              onClick={() => setSelectedSlot(1)}
              className={`absolute left-[2%] top-[39%] flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                selectedSlot === 1
                  ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-bold shadow-[0_0_14px_rgba(255,77,46,0.45)]'
                  : x2
                    ? 'bg-white text-black border-white font-bold'
                    : mouseBinds[1]
                      ? 'bg-[#1f1f26] border-[#FF4D2E]/60 text-white'
                      : 'bg-[#0c0c0f]/90 border-white/15 text-zinc-300 hover:border-white/35'
              }`}
            >
              <span>X2 Ön</span>
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
            </button>

            {/* Clickable X1 (Back Side Button) Callout */}
            <button
              type="button"
              onClick={() => setSelectedSlot(0)}
              className={`absolute left-[2%] top-[53%] flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                selectedSlot === 0
                  ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-bold shadow-[0_0_14px_rgba(255,77,46,0.45)]'
                  : x1
                    ? 'bg-white text-black border-white font-bold'
                    : mouseBinds[0]
                      ? 'bg-[#1f1f26] border-[#FF4D2E]/60 text-white'
                      : 'bg-[#0c0c0f]/90 border-white/15 text-zinc-300 hover:border-white/35'
              }`}
            >
              <span>X1 Arka</span>
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
            </button>
          </div>

          {/* Switch Debounce Health */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.06] text-center">
            <div className="hw-well rounded-lg py-2 px-1.5">
              <span className="hw-label block">SON ARALIK</span>
              <span className="text-[12px] font-mono tnum text-zinc-200">
                {m?.lastGapMs ? `${m.lastGapMs.toFixed(0)} ms` : '—'}
              </span>
            </div>
            <div className="hw-well rounded-lg py-2 px-1.5">
              <span className="hw-label block">EN KISA</span>
              <span className="text-[12px] font-mono tnum text-zinc-200">
                {m?.minGapMs ? `${m.minGapMs.toFixed(1)} ms` : '—'}
              </span>
            </div>
            <div className="hw-well rounded-lg py-2 px-1.5">
              <span className="hw-label block">ÇİFT TIK</span>
              <span className={`text-[12px] font-mono tnum font-semibold ${(m?.dblWarn ?? 0) > 0 ? 'text-[#FF4D2E]' : 'text-emerald-400'}`}>
                {(m?.dblWarn ?? 0) > 0 ? `${m?.dblWarn} uyarı` : 'Temiz'}
              </span>
            </div>
          </div>
        </div>

        {/* Right 7 cols: Side Button & MMB Remapper with Browser Back/Forward Suppression */}
        <div className="col-span-12 lg:col-span-7 hw-panel rounded-xl p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
            <div>
              <span className="hw-label block">YAN TUŞ & BAS-KONUŞ ATAMA (WH_MOUSE_LL)</span>
              <h3 className="text-[15px] font-semibold text-white mt-0.5">{selectedSlotMeta.name}</h3>
            </div>
            {currentBind.actionType !== 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                <ShieldBan className="w-3.5 h-3.5" />
                Tarayıcı Geri/İleri Engellendi
              </span>
            ) : (
              <span className="text-[11px] text-zinc-500">{selectedSlotMeta.defaultDesc}</span>
            )}
          </div>

          {/* 3 Remappable Mouse Buttons Strip */}
          <div className="grid grid-cols-3 gap-2">
            {REMAP_SLOTS.map((s) => {
              const b = mouseBinds[s.slot];
              const active = selectedSlot === s.slot;
              return (
                <button
                  key={s.slot}
                  onClick={() => setSelectedSlot(s.slot)}
                  className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                    active
                      ? 'bg-[#212128] border-[#FF4D2E]'
                      : 'bg-[#0b0b0e] border-white/[0.06] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-white">{s.code}</span>
                    {b && b.actionType !== 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D2E]" />}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate mt-1">
                    {b && b.actionType !== 0 ? b.label : 'Varsayılan'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 1-Click Discord Push-to-Talk & Browser-Block Presets */}
          <div className="hw-well rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-[#FF4D2E]" />
              <span className="hw-label">TEK TIKLA DISCORD BAS-KONUŞ & HIZLI ÖN AYARLAR</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                onClick={() =>
                  saveBind({
                    ...EMPTY_MOUSE_BIND,
                    actionType: 1,
                    vk1: 0x7c, // F13 — never conflicts with any game/browser!
                    label: 'Bas-Konuş (F13)',
                  })
                }
                className="px-2.5 py-2 rounded-lg text-[11px] font-medium bg-[#16161b] hover:bg-[#22222a] border border-white/[0.08] hover:border-[#FF4D2E] text-white transition cursor-pointer text-left"
              >
                <div className="font-semibold">DC Bas-Konuş (F13)</div>
                <div className="text-[10px] text-zinc-500">Çakışmasız · Geri gitmez</div>
              </button>

              <button
                onClick={() =>
                  saveBind({
                    ...EMPTY_MOUSE_BIND,
                    actionType: 1,
                    vk1: 0x7d, // F14
                    label: 'Bas-Konuş (F14)',
                  })
                }
                className="px-2.5 py-2 rounded-lg text-[11px] font-medium bg-[#16161b] hover:bg-[#22222a] border border-white/[0.08] hover:border-[#FF4D2E] text-white transition cursor-pointer text-left"
              >
                <div className="font-semibold">DC Bas-Konuş (F14)</div>
                <div className="text-[10px] text-zinc-500">2. Yan tuş için ideal</div>
              </button>

              <button
                onClick={() =>
                  saveBind({
                    ...EMPTY_MOUSE_BIND,
                    actionType: 1,
                    vk1: 0x4d, // M
                    vk2: 0x10, // Shift
                    vk3: 0x11, // Ctrl
                    label: 'DC Sustur (Ctrl+Shift+M)',
                  })
                }
                className="px-2.5 py-2 rounded-lg text-[11px] font-medium bg-[#16161b] hover:bg-[#22222a] border border-white/[0.08] hover:border-[#FF4D2E] text-white transition cursor-pointer text-left"
              >
                <div className="font-semibold">DC Mikrofon Sustur</div>
                <div className="text-[10px] text-zinc-500">Ctrl + Shift + M</div>
              </button>

              <button
                onClick={() =>
                  saveBind({
                    ...EMPTY_MOUSE_BIND,
                    actionType: 1,
                    vk1: 0x56, // V
                    label: 'Bas-Konuş (V)',
                  })
                }
                className="px-2.5 py-2 rounded-lg text-[11px] font-medium bg-[#16161b] hover:bg-[#22222a] border border-white/[0.08] text-zinc-200 transition cursor-pointer text-left"
              >
                <div className="font-semibold">Oyun Bas-Konuş (V)</div>
                <div className="text-[10px] text-zinc-500">Basılı tut = V</div>
              </button>

              <button
                onClick={() =>
                  saveBind({
                    ...EMPTY_MOUSE_BIND,
                    actionType: 6,
                    label: 'Devre Dışı (Engelli)',
                  })
                }
                className="px-2.5 py-2 rounded-lg text-[11px] font-medium bg-[#16161b] hover:bg-[#22222a] border border-white/[0.08] text-zinc-300 transition cursor-pointer text-left"
              >
                <div className="font-semibold">Sadece Engelle</div>
                <div className="text-[10px] text-zinc-500">Hiçbir şey yapmasın</div>
              </button>

              <button
                onClick={() => saveBind({ ...EMPTY_MOUSE_BIND })}
                className="px-2.5 py-2 rounded-lg text-[11px] font-medium bg-[#16161b] hover:bg-[#22222a] border border-white/[0.08] text-zinc-400 transition cursor-pointer text-left"
              >
                <div className="font-semibold">Varsayılana Dön</div>
                <div className="text-[10px] text-zinc-500">Normal Geri/İleri</div>
              </button>
            </div>
          </div>

          {/* Custom Action Editor */}
          <div className="space-y-3">
            <div className="grid grid-cols-6 gap-1.5">
              {(
                [
                  { t: 0, label: 'Varsayılan' },
                  { t: 1, label: 'Klavye' },
                  { t: 3, label: 'Medya' },
                  { t: 4, label: 'Makro' },
                  { t: 5, label: 'Uygulama' },
                  { t: 6, label: 'Engelle' },
                ] as { t: MouseButtonBind['actionType']; label: string }[]
              ).map(({ t, label }) => (
                <button
                  key={t}
                  onClick={() => {
                    if (t === 0) saveBind({ ...EMPTY_MOUSE_BIND });
                    else if (t === 1) saveBind({ ...EMPTY_MOUSE_BIND, actionType: 1, vk1: 0x7c, label: 'F13' });
                    else if (t === 3) saveBind({ ...EMPTY_MOUSE_BIND, actionType: 3, vk1: 0xad, label: 'Sesi Kapat (Mute)' });
                    else if (t === 4) {
                      const fm = macros[0];
                      saveBind({ ...EMPTY_MOUSE_BIND, actionType: 4, macroId: fm ? fm.id : -1, label: fm ? fm.name : 'Makro' });
                    } else if (t === 5)
                      saveBind({ ...EMPTY_MOUSE_BIND, actionType: 5, launchTarget: 'discord://', label: 'Discord' });
                    else if (t === 6) saveBind({ ...EMPTY_MOUSE_BIND, actionType: 6, label: 'Devre Dışı (Engelli)' });
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition ${
                    currentBind.actionType === t
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#0b0b0e] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {currentBind.actionType === 1 && (
              <div className="grid grid-cols-3 gap-2 hw-well rounded-lg p-3">
                <div>
                  <span className="hw-label block mb-1">DEĞİŞTİRİCİ 1</span>
                  <select
                    value={currentBind.vk3}
                    onChange={(e) => {
                      const vk3 = Number(e.target.value);
                      saveBind({ ...currentBind, vk3, label: buildKeyLabel(currentBind.vk1, currentBind.vk2, vk3) });
                    }}
                    className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-white"
                  >
                    {MODIFIER_OPTIONS.map((o) => (
                      <option key={o.vk} value={o.vk}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="hw-label block mb-1">DEĞİŞTİRİCİ 2</span>
                  <select
                    value={currentBind.vk2}
                    onChange={(e) => {
                      const vk2 = Number(e.target.value);
                      saveBind({ ...currentBind, vk2, label: buildKeyLabel(currentBind.vk1, vk2, currentBind.vk3) });
                    }}
                    className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-white"
                  >
                    {MODIFIER_OPTIONS.map((o) => (
                      <option key={o.vk} value={o.vk}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="hw-label block mb-1">TUŞ (BASILI TUTMA)</span>
                  <select
                    value={currentBind.vk1}
                    onChange={(e) => {
                      const vk1 = Number(e.target.value);
                      saveBind({ ...currentBind, vk1, label: buildKeyLabel(vk1, currentBind.vk2, currentBind.vk3) });
                    }}
                    className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-white"
                  >
                    {KEY_OPTIONS.filter((k) => k.category !== 'mouse' && k.category !== 'media').map((k) => (
                      <option key={k.vk} value={k.vk}>{k.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {currentBind.actionType === 3 && (
              <div className="hw-well rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {KEY_OPTIONS.filter((k) => k.category === 'media').map((k) => (
                  <button
                    key={k.vk}
                    onClick={() => saveBind({ ...currentBind, vk1: k.vk, label: k.label })}
                    className={`py-1.5 px-2 rounded-md text-[11px] border cursor-pointer ${
                      currentBind.vk1 === k.vk
                        ? 'bg-[#232329] border-white/25 text-white'
                        : 'bg-[#141418] border-white/[0.05] text-zinc-400'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            )}

            {currentBind.actionType === 4 && (
              <div className="hw-well rounded-lg p-3">
                <select
                  value={currentBind.macroId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    const found = macros.find((mc) => mc.id === id);
                    saveBind({ ...currentBind, macroId: id, label: found ? found.name : 'Makro' });
                  }}
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-2 text-[12px] text-white"
                >
                  {macros.map((mc) => (
                    <option key={mc.id} value={mc.id}>{mc.name}</option>
                  ))}
                </select>
              </div>
            )}

            {currentBind.actionType === 5 && (
              <div className="hw-well rounded-lg p-3 space-y-2">
                <input
                  type="text"
                  value={currentBind.launchTarget}
                  onChange={(e) =>
                    saveBind({ ...currentBind, launchTarget: e.target.value, label: e.target.value.slice(0, 22) || 'Başlat' })
                  }
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] font-mono text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_LAUNCH_PRESETS.map((pr) => (
                    <button
                      key={pr.label}
                      onClick={() => saveBind({ ...currentBind, launchTarget: pr.target, label: pr.label })}
                      className="text-[11px] px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 cursor-pointer"
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-zinc-500 leading-relaxed">
              <b>Discord Bas-Konuş İpucu:</b> <b>X1 Arka</b> tuşunu <b>DC Bas-Konuş (F13)</b> yap, ardından Discord
              Ayarlar → Ses & Görüntü → Bas-Konuş kısayoluna tıkla ve farenin yan tuşuna bas (<code>F13</code> olarak
              kaydedilir; Chrome/Edge/Explorer asla geri gitmez!).
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Row: Polling Rate Oscilloscope + Real DPI Calibration */}
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 lg:col-span-7 hw-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="hw-label">RAW INPUT POLLING RATE (8000 HZ)</span>
            <span className="text-[11px] font-mono tnum text-zinc-500">Mesafe: {Math.round(m?.dist ?? 0)} count</span>
          </div>

          <div className="grid grid-cols-4 gap-2.5 mb-3">
            <div className="hw-well rounded-lg px-3 py-2">
              <span className="hw-label block">ANLIK</span>
              <div className="text-lg font-mono font-semibold tnum text-white">{Math.round(hz)} Hz</div>
            </div>
            <div className="hw-well rounded-lg px-3 py-2">
              <span className="hw-label block">ZİRVE</span>
              <div className="text-lg font-mono font-semibold tnum text-[#FF4D2E]">{Math.round(peakHz)} Hz</div>
            </div>
            <div className="hw-well rounded-lg px-3 py-2">
              <span className="hw-label block">ORT.</span>
              <div className="text-base font-mono tnum text-zinc-200">{avgMs > 0 ? `${avgMs.toFixed(2)} ms` : '—'}</div>
            </div>
            <div className="hw-well rounded-lg px-3 py-2">
              <span className="hw-label block">EN İYİ</span>
              <div className="text-base font-mono tnum text-zinc-200">{minMs > 0 ? `${minMs.toFixed(2)} ms` : '—'}</div>
            </div>
          </div>

          <div className="hw-well rounded-lg px-3 py-2">
            <svg viewBox="0 0 340 64" className="w-full h-14">
              <line x1="0" y1="8" x2="340" y2="8" stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />
              <line x1="0" y1="34" x2="340" y2="34" stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />
              <path d={sparkPath} fill="none" stroke="#FF4D2E" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-5 hw-panel rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-[#FF4D2E]" />
              <span className="hw-label">GERÇEK DPI ÖLÇER</span>
            </div>
            <button
              onClick={toggleDpiMeasure}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                measuringDpi ? 'bg-[#FF4D2E] text-black' : 'bg-white hover:bg-zinc-200 text-black'
              }`}
            >
              {measuringDpi ? 'Bitir' : 'Başlat'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="hw-well rounded-lg p-2.5">
              <span className="hw-label block">MESAFE (CM)</span>
              <input
                type="number"
                min={2}
                max={50}
                value={targetCm}
                onChange={(e) => setTargetCm(Math.max(1, Number(e.target.value) || 10))}
                className="w-full bg-transparent text-base font-mono tnum text-white focus:outline-none mt-0.5"
              />
            </div>
            <div className="hw-well rounded-lg p-2.5">
              <span className="hw-label block">HEDEF DPI</span>
              <input
                type="number"
                min={100}
                max={30000}
                step={50}
                value={nominalDpi}
                onChange={(e) => setNominalDpi(Math.max(100, Number(e.target.value) || 800))}
                className="w-full bg-transparent text-base font-mono tnum text-white focus:outline-none mt-0.5"
              />
            </div>
            <div className="hw-well rounded-lg p-2.5">
              <span className="hw-label block">{measuringDpi ? 'COUNT' : 'GERÇEK'}</span>
              <div className="text-base font-mono tnum font-semibold text-[#FF4D2E] mt-0.5">
                {measuringDpi ? liveDeltaCounts : measuredDpi !== null ? measuredDpi : '—'}
              </div>
            </div>
          </div>

          {deviationPct !== null && !measuringDpi ? (
            <div className="flex items-center gap-2 text-[11px] hw-well rounded-lg px-3 py-2">
              {Math.abs(deviationPct) < 6 ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-[#FF4D2E] shrink-0" />
              )}
              <span className="text-zinc-300">
                Sapma: <b className="font-mono text-white">{deviationPct >= 0 ? `+${deviationPct.toFixed(1)}%` : `${deviationPct.toFixed(1)}%`}</b>
              </span>
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500">
              Başlat&apos;a bas, fareyi tam <b>{targetCm} cm</b> düz kaydır ve Bitir&apos;e bas.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
