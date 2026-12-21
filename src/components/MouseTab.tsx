import React, { useEffect, useState } from 'react';
import { RotateCcw, Ruler, AlertTriangle, CheckCircle2, Mic, ShieldBan } from 'lucide-react';
import { ControllerState, MacroDefinition, MouseButtonBind } from '../types';
import { KEY_OPTIONS, MODIFIER_OPTIONS, QUICK_LAUNCH_PRESETS, vkToLabel } from '../constants';

interface Props {
  state: ControllerState | null;
  viewMode: 'remap' | 'sensor';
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
  label: 'Varsayılan',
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
  viewMode,
  mouseBinds,
  macros,
  onChangeMouseBinds,
  onResetMouse,
}) => {
  const m = state?.mouse;
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [hzHistory, setHzHistory] = useState<number[]>(() => Array(64).fill(0));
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
      const x = (i / (hzHistory.length - 1)) * 420;
      const y = 74 - (Math.min(v, maxChartHz) / maxChartHz) * 64;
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
    <div className="space-y-6 pb-8">
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-white">
            {viewMode === 'remap' ? 'Yan Tuşlar & Bas-Konuş' : 'Sensör, Polling & DPI Testi'}
          </h1>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            {viewMode === 'remap'
              ? 'Yan tuşlara özel görev atadığında tarayıcı Geri/İleri hareketi otomatik engellenir'
              : '8000Hz Raw Input polling hızı, switch çift tıklama kontrolü ve gerçek DPI sapma ölçümü'}
          </p>
        </div>

        {viewMode === 'sensor' && (
          <button
            onClick={() => {
              onResetMouse();
              setHzHistory(Array(64).fill(0));
              setMeasuredDpi(null);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1c1c22] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Sıfırla
          </button>
        )}
      </div>

      {viewMode === 'remap' ? (
        <div className="grid grid-cols-12 gap-5 items-stretch">
          {/* Left 5 cols: Real Viper V3 Product Showcase */}
          <div className="col-span-12 lg:col-span-5 hw-panel rounded-2xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-zinc-200">Razer Viper V3 HyperSpeed</span>
              <span className="text-[11px] font-mono tnum text-zinc-500">{m?.clicks ?? 0} tık</span>
            </div>

            <div className="relative mx-auto w-full max-w-[340px] aspect-square flex items-center justify-center my-2">
              <img
                src="./assets/viper-v3-hyperspeed.png"
                alt="Razer Viper V3 HyperSpeed"
                draggable={false}
                className="w-[86%] h-[86%] object-contain select-none drop-shadow-[0_26px_38px_rgba(0,0,0,0.85)]"
              />

              {/* LMB / RMB live dots */}
              <div
                className={`pointer-events-none absolute left-[41%] top-[27%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border transition-all duration-75 ${
                  lmb ? 'bg-[#FF4D2E]/85 border-white scale-110 shadow-[0_0_16px_#FF4D2E]' : 'bg-black/35 border-white/15'
                }`}
              />
              <div
                className={`pointer-events-none absolute left-[59%] top-[27%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border transition-all duration-75 ${
                  rmb ? 'bg-[#FF4D2E]/85 border-white scale-110 shadow-[0_0_16px_#FF4D2E]' : 'bg-black/35 border-white/15'
                }`}
              />

              {/* Clickable MMB */}
              <button
                type="button"
                onClick={() => setSelectedSlot(2)}
                className={`absolute right-[3%] top-[24%] px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                  selectedSlot === 2
                    ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-bold'
                    : mmb
                      ? 'bg-white text-black border-white font-bold'
                      : mouseBinds[2]
                        ? 'bg-[#1d1d23] border-[#FF4D2E]/60 text-white'
                        : 'bg-[#0c0c0e]/95 border-white/15 text-zinc-300 hover:border-white/35'
                }`}
              >
                MMB
              </button>

              {/* Clickable X2 */}
              <button
                type="button"
                onClick={() => setSelectedSlot(1)}
                className={`absolute left-[2%] top-[39%] px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                  selectedSlot === 1
                    ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-bold'
                    : x2
                      ? 'bg-white text-black border-white font-bold'
                      : mouseBinds[1]
                        ? 'bg-[#1d1d23] border-[#FF4D2E]/60 text-white'
                        : 'bg-[#0c0c0e]/95 border-white/15 text-zinc-300 hover:border-white/35'
                }`}
              >
                X2 Ön
              </button>

              {/* Clickable X1 */}
              <button
                type="button"
                onClick={() => setSelectedSlot(0)}
                className={`absolute left-[2%] top-[53%] px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                  selectedSlot === 0
                    ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black font-bold'
                    : x1
                      ? 'bg-white text-black border-white font-bold'
                      : mouseBinds[0]
                        ? 'bg-[#1d1d23] border-[#FF4D2E]/60 text-white'
                        : 'bg-[#0c0c0e]/95 border-white/15 text-zinc-300 hover:border-white/35'
                }`}
              >
                X1 Arka
              </button>
            </div>

            <div className="text-[11px] text-zinc-500 text-center">
              Atama yapmak için doğrudan fare üzerindeki tuşa tıklayın
            </div>
          </div>

          {/* Right 7 cols: Spacious Remap & Discord PTT Studio */}
          <div className="col-span-12 lg:col-span-7 hw-panel rounded-2xl p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
              <h2 className="text-[15px] font-semibold text-white">{selectedSlotMeta.name}</h2>
              {currentBind.actionType !== 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  <ShieldBan className="w-3.5 h-3.5" />
                  Tarayıcı Geri/İleri Engelli
                </span>
              ) : (
                <span className="text-[11px] text-zinc-500">{selectedSlotMeta.defaultDesc}</span>
              )}
            </div>

            {/* 3 Slots */}
            <div className="grid grid-cols-3 gap-2.5">
              {REMAP_SLOTS.map((s) => {
                const b = mouseBinds[s.slot];
                const active = selectedSlot === s.slot;
                return (
                  <button
                    key={s.slot}
                    onClick={() => setSelectedSlot(s.slot)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      active ? 'bg-[#1d1d23] border-[#FF4D2E]' : 'bg-[#0a0a0c] border-white/[0.06] hover:border-white/15'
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

            {/* Discord PTT Quick Presets */}
            <div className="hw-well rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-[#FF4D2E]" />
                <span className="hw-label">HIZLI DISCORD BAS-KONUŞ & ÖN AYARLAR</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { title: 'DC Bas-Konuş (F13)', sub: 'Çakışmasız · Geri gitmez', bind: { ...EMPTY_MOUSE_BIND, actionType: 1 as const, vk1: 0x7c, label: 'Bas-Konuş (F13)' } },
                  { title: 'DC Bas-Konuş (F14)', sub: '2. Yan tuş için ideal', bind: { ...EMPTY_MOUSE_BIND, actionType: 1 as const, vk1: 0x7d, label: 'Bas-Konuş (F14)' } },
                  { title: 'DC Sustur', sub: 'Ctrl + Shift + M', bind: { ...EMPTY_MOUSE_BIND, actionType: 1 as const, vk1: 0x4d, vk2: 0x10, vk3: 0x11, label: 'DC Sustur (Ctrl+Shift+M)' } },
                  { title: 'Oyun Bas-Konuş (V)', sub: 'Basılı tut = V', bind: { ...EMPTY_MOUSE_BIND, actionType: 1 as const, vk1: 0x56, label: 'Bas-Konuş (V)' } },
                  { title: 'Sadece Engelle', sub: 'Geri/İleri kapat', bind: { ...EMPTY_MOUSE_BIND, actionType: 6 as const, label: 'Devre Dışı (Engelli)' } },
                  { title: 'Varsayılana Dön', sub: 'Normal Geri/İleri', bind: { ...EMPTY_MOUSE_BIND } },
                ].map((preset) => (
                  <button
                    key={preset.title}
                    onClick={() => saveBind(preset.bind)}
                    className="px-3 py-2 rounded-lg text-[11px] bg-[#141418] hover:bg-[#1e1e25] border border-white/[0.06] hover:border-[#FF4D2E]/70 text-left transition cursor-pointer"
                  >
                    <div className="font-semibold text-zinc-100">{preset.title}</div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">{preset.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Action Picker */}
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
                      else if (t === 3) saveBind({ ...EMPTY_MOUSE_BIND, actionType: 3, vk1: 0xad, label: 'Sesi Kapat' });
                      else if (t === 4) {
                        const fm = macros[0];
                        saveBind({ ...EMPTY_MOUSE_BIND, actionType: 4, macroId: fm ? fm.id : -1, label: fm ? fm.name : 'Makro' });
                      } else if (t === 5) saveBind({ ...EMPTY_MOUSE_BIND, actionType: 5, launchTarget: 'discord://', label: 'Discord' });
                      else if (t === 6) saveBind({ ...EMPTY_MOUSE_BIND, actionType: 6, label: 'Devre Dışı' });
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition ${
                      currentBind.actionType === t
                        ? 'bg-[#232329] border-white/25 text-white'
                        : 'bg-[#0a0a0c] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {currentBind.actionType === 1 && (
                <div className="grid grid-cols-3 gap-2.5 hw-well rounded-xl p-3">
                  <div>
                    <span className="hw-label block mb-1">DEĞİŞTİRİCİ 1</span>
                    <select
                      value={currentBind.vk3}
                      onChange={(e) => {
                        const vk3 = Number(e.target.value);
                        saveBind({ ...currentBind, vk3, label: buildKeyLabel(currentBind.vk1, currentBind.vk2, vk3) });
                      }}
                      className="w-full bg-[#151519] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-white"
                    >
                      {MODIFIER_OPTIONS.map((o) => <option key={o.vk} value={o.vk}>{o.label}</option>)}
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
                      className="w-full bg-[#151519] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-white"
                    >
                      {MODIFIER_OPTIONS.map((o) => <option key={o.vk} value={o.vk}>{o.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <span className="hw-label block mb-1">ANA TUŞ</span>
                    <select
                      value={currentBind.vk1}
                      onChange={(e) => {
                        const vk1 = Number(e.target.value);
                        saveBind({ ...currentBind, vk1, label: buildKeyLabel(vk1, currentBind.vk2, currentBind.vk3) });
                      }}
                      className="w-full bg-[#151519] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-white"
                    >
                      {KEY_OPTIONS.filter((k) => k.category !== 'mouse' && k.category !== 'media').map((k) => (
                        <option key={k.vk} value={k.vk}>{k.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {currentBind.actionType === 3 && (
                <div className="hw-well rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {KEY_OPTIONS.filter((k) => k.category === 'media').map((k) => (
                    <button
                      key={k.vk}
                      onClick={() => saveBind({ ...currentBind, vk1: k.vk, label: k.label })}
                      className={`py-1.5 px-2 rounded-md text-[11px] border cursor-pointer ${
                        currentBind.vk1 === k.vk ? 'bg-[#232329] border-white/25 text-white' : 'bg-[#141418] border-white/[0.05] text-zinc-400'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
              )}

              {currentBind.actionType === 4 && (
                <div className="hw-well rounded-xl p-3">
                  <select
                    value={currentBind.macroId}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      const found = macros.find((mc) => mc.id === id);
                      saveBind({ ...currentBind, macroId: id, label: found ? found.name : 'Makro' });
                    }}
                    className="w-full bg-[#151519] border border-white/[0.08] rounded-md px-2.5 py-2 text-[12px] text-white"
                  >
                    {macros.map((mc) => <option key={mc.id} value={mc.id}>{mc.name}</option>)}
                  </select>
                </div>
              )}

              {currentBind.actionType === 5 && (
                <div className="hw-well rounded-xl p-3 space-y-2">
                  <input
                    type="text"
                    value={currentBind.launchTarget}
                    onChange={(e) => saveBind({ ...currentBind, launchTarget: e.target.value, label: e.target.value.slice(0, 22) || 'Başlat' })}
                    className="w-full bg-[#151519] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] font-mono text-white"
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
            </div>
          </div>
        </div>
      ) : (
        /* Spacious Sensor, 8000Hz Polling, Debounce & DPI View */
        <div className="space-y-5">
          <div className="hw-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-white">8000 Hz Raw Input Polling Osiloskopu</h3>
              <span className="text-[12px] font-mono tnum text-zinc-500">Toplam Mesafe: {Math.round(m?.dist ?? 0)} count</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="hw-well rounded-xl px-4 py-3">
                <span className="hw-label block">ANLIK HIZ</span>
                <div className="text-2xl font-mono font-semibold tnum text-white mt-1">{Math.round(hz)} Hz</div>
              </div>
              <div className="hw-well rounded-xl px-4 py-3">
                <span className="hw-label block">ZİRVE</span>
                <div className="text-2xl font-mono font-semibold tnum text-[#FF4D2E] mt-1">{Math.round(peakHz)} Hz</div>
              </div>
              <div className="hw-well rounded-xl px-4 py-3">
                <span className="hw-label block">ORTALAMA</span>
                <div className="text-xl font-mono tnum text-zinc-200 mt-1">{avgMs > 0 ? `${avgMs.toFixed(2)} ms` : '—'}</div>
              </div>
              <div className="hw-well rounded-xl px-4 py-3">
                <span className="hw-label block">EN İYİ</span>
                <div className="text-xl font-mono tnum text-zinc-200 mt-1">{minMs > 0 ? `${minMs.toFixed(2)} ms` : '—'}</div>
              </div>
            </div>

            <div className="hw-well rounded-xl p-4">
              <svg viewBox="0 0 420 80" className="w-full h-24">
                <line x1="0" y1="12" x2="420" y2="12" stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />
                <line x1="0" y1="42" x2="420" y2="42" stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />
                <path d={sparkPath} fill="none" stroke="#FF4D2E" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-5">
            {/* Switch Debounce Health */}
            <div className="col-span-12 lg:col-span-5 hw-panel rounded-2xl p-6 space-y-4">
              <h3 className="text-[14px] font-semibold text-white">Switch Çift Tıklama Testi</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="hw-well rounded-xl p-3.5">
                  <span className="hw-label block">TOPLAM TIK</span>
                  <div className="text-xl font-mono tnum text-white mt-1">{m?.clicks ?? 0}</div>
                </div>
                <div className="hw-well rounded-xl p-3.5">
                  <span className="hw-label block">SON ARALIK</span>
                  <div className="text-xl font-mono tnum text-zinc-200 mt-1">{m?.lastGapMs ? `${m.lastGapMs.toFixed(0)} ms` : '—'}</div>
                </div>
                <div className="hw-well rounded-xl p-3.5">
                  <span className="hw-label block">EN KISA ARALIK</span>
                  <div className="text-xl font-mono tnum text-zinc-200 mt-1">{m?.minGapMs ? `${m.minGapMs.toFixed(1)} ms` : '—'}</div>
                </div>
                <div className="hw-well rounded-xl p-3.5">
                  <span className="hw-label block">SWITCH SAĞLIĞI</span>
                  <div className={`text-lg font-mono font-semibold mt-1 ${(m?.dblWarn ?? 0) > 0 ? 'text-[#FF4D2E]' : 'text-emerald-400'}`}>
                    {(m?.dblWarn ?? 0) > 0 ? `${m?.dblWarn} Çift Tık` : 'Temiz'}
                  </div>
                </div>
              </div>
            </div>

            {/* Real DPI Deviation Calculator */}
            <div className="col-span-12 lg:col-span-7 hw-panel rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#FF4D2E]" />
                  <h3 className="text-[14px] font-semibold text-white">Gerçek DPI Sapma Ölçer</h3>
                </div>
                <button
                  onClick={toggleDpiMeasure}
                  className={`px-4 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition ${
                    measuringDpi ? 'bg-[#FF4D2E] text-black' : 'bg-white hover:bg-zinc-200 text-black'
                  }`}
                >
                  {measuringDpi ? 'Ölçümü Bitir' : 'Ölçümü Başlat'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="hw-well rounded-xl p-3.5">
                  <span className="hw-label block">MESAFE (CM)</span>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    value={targetCm}
                    onChange={(e) => setTargetCm(Math.max(1, Number(e.target.value) || 10))}
                    className="w-full bg-transparent text-xl font-mono tnum text-white focus:outline-none mt-1"
                  />
                </div>
                <div className="hw-well rounded-xl p-3.5">
                  <span className="hw-label block">HEDEF DPI</span>
                  <input
                    type="number"
                    min={100}
                    max={30000}
                    step={50}
                    value={nominalDpi}
                    onChange={(e) => setNominalDpi(Math.max(100, Number(e.target.value) || 800))}
                    className="w-full bg-transparent text-xl font-mono tnum text-white focus:outline-none mt-1"
                  />
                </div>
                <div className="hw-well rounded-xl p-3.5">
                  <span className="hw-label block">{measuringDpi ? 'CANLI COUNT' : 'ÖLÇÜLEN DPI'}</span>
                  <div className="text-xl font-mono tnum font-semibold text-[#FF4D2E] mt-1">
                    {measuringDpi ? liveDeltaCounts : measuredDpi !== null ? measuredDpi : '—'}
                  </div>
                </div>
              </div>

              {deviationPct !== null && !measuringDpi ? (
                <div className="flex items-center gap-2 text-[12px] hw-well rounded-xl px-4 py-2.5">
                  {Math.abs(deviationPct) < 6 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#FF4D2E] shrink-0" />
                  )}
                  <span className="text-zinc-300">
                    Sensör Sapması:{' '}
                    <b className="font-mono text-white">
                      {deviationPct >= 0 ? `+${deviationPct.toFixed(1)}%` : `${deviationPct.toFixed(1)}%`}
                    </b>{' '}
                    ({nominalDpi} → {measuredDpi} DPI)
                  </span>
                </div>
              ) : (
                <p className="text-[12px] text-zinc-500">
                  Başlat&apos;a basıp fareyi cetvel yanında tam <b>{targetCm} cm</b> düz kaydırın, ardından Bitir&apos;e basın.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
