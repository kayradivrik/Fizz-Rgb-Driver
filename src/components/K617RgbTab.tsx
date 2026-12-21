import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Pagination, Mousewheel } from 'swiper/modules';
import { Paintbrush, Save, Trash2, Cpu, RotateCcw, Flame } from 'lucide-react';
import { ControllerState, K617ProfileItem, K617RgbSettings } from '../types';
import {
  K617_COLOR_SWATCHES,
  K617_EFFECTS,
  K617_FW_EFFECTS,
  K617_KEYS,
  hexToRgb,
  rgbToHex,
} from '../k617Constants';
import { HwSlider, SegmentedControl } from './ui';

interface Props {
  state: ControllerState | null;
  rgb: K617RgbSettings;
  onChange: (next: K617RgbSettings) => void;
  keyCounts: number[];
  totalKeystrokes: number;
  wpm: number;
  peakWpm: number;
  apm: number;
  onResetHeatmap: () => void;
}

const ROWS = [0, 1, 2, 3, 4].map((r) => K617_KEYS.filter((k) => k.row === r));

function isKeyPressed(state: ControllerState | null, idx: number): boolean {
  if (!state?.kbd) return false;
  if (idx < 32) return ((state.kbd.pressedLo >>> idx) & 1) === 1;
  return ((state.kbd.pressedHi >>> (idx - 32)) & 1) === 1;
}

function heatToColor(ratio: number): string {
  if (ratio <= 0.001) return '#18181b';
  if (ratio < 0.35) return '#7c2d12';
  if (ratio < 0.7) return '#ea580c';
  if (ratio < 0.9) return '#FF4D2E';
  return '#ffffff';
}

export const K617RgbTab: React.FC<Props> = ({
  state,
  rgb,
  onChange,
  keyCounts,
  totalKeystrokes,
  wpm,
  peakWpm,
  apm,
  onResetHeatmap,
}) => {
  const [profiles, setProfiles] = useState<K617ProfileItem[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>('');
  const [newProfileName, setNewProfileName] = useState('');
  const [brushColor, setBrushColor] = useState('#FF4D2E');
  const [painting, setPainting] = useState(false);
  const [effectTab, setEffectTab] = useState<'software' | 'profiles' | 'firmware' | 'heatmap'>('software');
  const [fwSpeed, setFwSpeed] = useState(3);
  const [fwBright, setFwBright] = useState(4);
  const [fwNotice, setFwNotice] = useState('');
  const subPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!subPanelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(subPanelRef.current, {
        opacity: 0,
        y: 8,
        duration: 0.28,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, subPanelRef);
    return () => ctx.revert();
  }, [effectTab]);

  const update = (patch: Partial<K617RgbSettings>) => onChange({ ...rgb, ...patch });

  const refreshProfiles = async () => {
    const list = await window.shooter3?.listK617Profiles();
    if (list) setProfiles(list);
  };

  useEffect(() => {
    refreshProfiles();
    const stopPaint = () => setPainting(false);
    window.addEventListener('mouseup', stopPaint);
    return () => window.removeEventListener('mouseup', stopPaint);
  }, []);

  const paintKey = (keyId: string) => {
    const nextRgb = hexToRgb(brushColor);
    const nextPerKey = { ...rgb.perKey, [keyId]: nextRgb };
    update({ mode: 2, perKey: nextPerKey });
    setActiveProfileId('');
  };

  const paintZone = (ids: string[], hex: string) => {
    const c = hexToRgb(hex);
    const nextPerKey = { ...rgb.perKey };
    for (const id of ids) nextPerKey[id] = c;
    update({ mode: 2, perKey: nextPerKey });
    setActiveProfileId('');
  };

  const fillAll = (hex: string) => paintZone(K617_KEYS.map((k) => k.id), hex);

  const applyProfile = (prof: K617ProfileItem) => {
    const nextPerKey: Record<string, [number, number, number]> = { ...rgb.perKey };
    for (const k of K617_KEYS) {
      if (prof.colors[k.id]) nextPerKey[k.id] = prof.colors[k.id];
    }
    setActiveProfileId(prof.id);
    update({ mode: 2, perKey: nextPerKey });
  };

  const handleSaveProfile = async () => {
    const name = newProfileName.trim() || `K617 Profil ${profiles.length + 1}`;
    const res = await window.shooter3?.saveK617Profile({ name, colors: rgb.perKey });
    if (res?.ok) {
      setNewProfileName('');
      await refreshProfiles();
      if (res.id) setActiveProfileId(res.id);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    await window.shooter3?.deleteK617Profile(id);
    if (activeProfileId === id) setActiveProfileId('');
    await refreshProfiles();
  };

  const handleSendFirmware = async (effectName: string, label: string) => {
    const ok = await window.shooter3?.sendK617Firmware({
      effectName,
      color: hexToRgb(rgb.primaryColor),
      speed: fwSpeed,
      brightness: fwBright,
    });
    if (ok) {
      update({ mode: 0 });
      setFwNotice(`${label} donanım belleğine uygulandı`);
      setTimeout(() => setFwNotice(''), 2600);
    }
  };

  const maxCount = Math.max(1, ...keyCounts);
  const topKeys = K617_KEYS.map((k) => ({ label: k.label, count: keyCounts[k.index] || 0 }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const getKeyPreviewColor = (keyId: string, keyIdx: number): string => {
    if (effectTab === 'heatmap') {
      return heatToColor((keyCounts[keyIdx] || 0) / maxCount);
    }
    if (rgb.mode === 23) return '#111114';
    if (rgb.mode === 2) {
      const c = rgb.perKey[keyId] ?? [255, 77, 46];
      return rgbToHex(c);
    }
    if (rgb.mode === 1) return rgb.primaryColor;
    if (rgb.mode === 12 || rgb.mode === 20) return '#22C55E';
    if (rgb.mode === 13) return '#FF6B00';
    if (rgb.mode === 16) return '#34D399';
    if (rgb.mode === 17) return '#38BDF8';
    return rgb.primaryColor;
  };

  const kbdFound = state?.kbd?.found ?? false;
  const isAudioMode = rgb.mode === 24 || rgb.mode === 25 || rgb.mode === 26;
  const audioPeak = state?.kbd?.audioPeak ?? 0;

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="hw-label block">REDRAGON K617 FIZZ · 60% RGB</span>
          <div className="flex items-center gap-2.5 mt-0.5">
            <h2 className="text-lg font-semibold tracking-tight text-white">Aydınlatma, Senkron & Isı Haritası</h2>
            <span className="flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded bg-[#141417] border border-white/[0.07] text-zinc-400">
              <span className={`w-1.5 h-1.5 rounded-full ${kbdFound ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
              {kbdFound ? `0x${state?.kbd?.vid}:0x${state?.kbd?.pid} · ${state?.kbd?.fw}` : 'Bekleniyor'}
            </span>
          </div>
        </div>

        <SegmentedControl
          value={effectTab}
          onChange={setEffectTab}
          options={[
            { value: 'software', label: 'Efektler (27)' },
            { value: 'profiles', label: `Profiller (${profiles.length})` },
            { value: 'firmware', label: 'Firmware' },
            { value: 'heatmap', label: 'Isı Haritası' },
          ]}
        />
      </div>

      {/* Interactive 60% Physical Redragon K617 Keyboard Canvas */}
      <div className="hw-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {effectTab === 'heatmap' ? (
              <Flame className="w-3.5 h-3.5 text-[#FF4D2E]" />
            ) : (
              <Paintbrush className="w-3.5 h-3.5 text-[#FF4D2E]" />
            )}
            <span className="hw-label">
              {effectTab === 'heatmap'
                ? 'CANLI TUŞ BASIM ISI HARİTASI — K617 ÜZERİNDE YAZDIKÇA GÜNCELLENİR'
                : 'ETKİLEŞİMLİ 60% K617 TUVAL — BOYAMAK İÇİN TIKLA VEYA SÜRÜKLE'}
            </span>
          </div>

          {effectTab === 'heatmap' ? (
            <button
              onClick={onResetHeatmap}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.07] text-zinc-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Haritayı Sıfırla
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[#0b0b0d] border border-white/[0.06] rounded-lg px-2 py-1">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => setBrushColor(e.target.value)}
                  className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                />
                {K617_COLOR_SWATCHES.slice(0, 7).map((sw) => (
                  <button
                    key={sw}
                    onClick={() => setBrushColor(sw)}
                    className={`w-4 h-4 rounded-sm border cursor-pointer transition ${
                      brushColor.toLowerCase() === sw.toLowerCase() ? 'border-white scale-110' : 'border-white/15'
                    }`}
                    style={{ backgroundColor: sw }}
                  />
                ))}
              </div>
              <button
                onClick={() => paintZone(['w', 'a', 's', 'd'], brushColor)}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.07] text-zinc-300 cursor-pointer"
              >
                WASD
              </button>
              <button
                onClick={() => paintZone(['1', '2', '3', '4', '5'], brushColor)}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.07] text-zinc-300 cursor-pointer"
              >
                1-5
              </button>
              <button
                onClick={() => fillAll(brushColor)}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.07] text-zinc-300 cursor-pointer"
              >
                Hepsini Boya
              </button>
              <button
                onClick={() => fillAll('#000000')}
                title="Temizle"
                className="p-1.5 rounded-md bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.07] text-zinc-400 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Machined 60% Keyboard Deck */}
        <div className="bg-[#09090b] border border-white/[0.07] rounded-xl p-3.5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]">
          <div className="space-y-1.5">
            {ROWS.map((rowKeys, rIdx) => (
              <div key={rIdx} className="flex gap-1.5 w-full">
                {rowKeys.map((k) => {
                  const pressed = isKeyPressed(state, k.index);
                  const ledColor = getKeyPreviewColor(k.id, k.index);
                  const count = keyCounts[k.index] || 0;
                  const isDim = ledColor === '#18181b' || ledColor === '#000000' || ledColor === '#111114';
                  return (
                    <button
                      key={k.id}
                      type="button"
                      onMouseDown={() => {
                        if (effectTab === 'heatmap') return;
                        setPainting(true);
                        paintKey(k.id);
                      }}
                      onMouseEnter={() => {
                        if (effectTab !== 'heatmap' && painting) paintKey(k.id);
                      }}
                      style={{
                        flexGrow: k.w,
                        flexBasis: 0,
                        borderColor: pressed ? '#ffffff' : isDim ? 'rgba(255,255,255,0.08)' : `${ledColor}99`,
                        backgroundColor:
                          effectTab === 'heatmap' && count > 0
                            ? `${ledColor}33`
                            : pressed
                              ? '#26262e'
                              : '#141418',
                        boxShadow: pressed
                          ? `0 0 12px ${ledColor}`
                          : isDim
                            ? 'none'
                            : `inset 0 -2px 0 ${ledColor}, 0 0 10px ${ledColor}22`,
                      }}
                      className={`h-11 rounded-md border flex flex-col items-center justify-center relative transition-transform duration-75 cursor-pointer select-none ${
                        pressed ? 'scale-[0.96]' : 'hover:bg-[#1b1b21]'
                      }`}
                    >
                      <span
                        className="text-[10px] font-mono font-semibold leading-none"
                        style={{ color: isDim ? '#52525b' : ledColor }}
                      >
                        {k.label}
                      </span>
                      {effectTab === 'heatmap' ? (
                        <span className="text-[8px] font-mono tnum text-zinc-400 mt-0.5 leading-none">
                          {count > 0 ? count : ''}
                        </span>
                      ) : (
                        k.sub && <span className="text-[8px] font-mono text-zinc-600 mt-0.5 leading-none">{k.sub}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Split */}
      <div className="grid grid-cols-12 gap-5">
        <div ref={subPanelRef} className="col-span-12 lg:col-span-8 hw-panel rounded-xl p-5">
          {effectTab === 'software' && (
            <div className="space-y-4">
              {(
                [
                  { g: 'sync', label: 'SES (WASAPI), EKRAN AMBILIGHT & SHOOTER III SENKRON' },
                  { g: 'basic', label: 'TEMEL MODLAR' },
                  { g: 'ambient', label: 'ORTAM & DALGA EFEKTLERİ' },
                  { g: 'reactive', label: 'REAKTİF YAZIM EFEKTLERİ' },
                  { g: 'special', label: 'ÖZEL EFEKTLER' },
                ] as const
              ).map(({ g, label }) => (
                <div key={g}>
                  <span className="hw-label block mb-2">{label}</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {K617_EFFECTS.filter((e) => e.group === g).map((eff) => {
                      const active = rgb.mode === eff.id;
                      return (
                        <button
                          key={eff.id}
                          onClick={() => update({ mode: eff.id })}
                          className={`px-3 py-2 rounded-lg text-[12px] font-medium border text-left transition cursor-pointer truncate ${
                            active
                              ? 'bg-[#232329] border-[#FF4D2E] text-white'
                              : 'bg-[#0b0b0d] border-white/[0.06] text-zinc-400 hover:text-zinc-100 hover:border-white/15'
                          }`}
                        >
                          {eff.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {effectTab === 'profiles' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="hw-label">KAYITLI K617 PROFİLLERİ</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="Yeni profil adı..."
                    className="hw-well rounded-lg px-2.5 py-1.5 text-[12px] text-white w-44 focus:outline-none focus:border-white/25"
                  />
                  <button
                    onClick={handleSaveProfile}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Kaydet
                  </button>
                </div>
              </div>

              <Swiper
                modules={[FreeMode, Pagination, Mousewheel]}
                spaceBetween={12}
                slidesPerView={1.4}
                freeMode={{ enabled: true, momentumRatio: 0.4 }}
                mousewheel={{ forceToAxis: true }}
                pagination={{ clickable: true }}
                breakpoints={{
                  640: { slidesPerView: 2.3 },
                  1024: { slidesPerView: 2.6 },
                }}
                className="studio-swiper"
              >
                {profiles.map((prof) => {
                  const active = activeProfileId === prof.id && rgb.mode === 2;
                  const miniRows = [
                    ['esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'backspace'],
                    ['tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'backslash'],
                    ['caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'enter'],
                    ['lshift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'comma', 'period', 'rshift'],
                  ];
                  return (
                    <SwiperSlide key={prof.id}>
                      <div
                        onClick={() => applyProfile(prof)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all duration-200 flex flex-col justify-between gap-3 hover:-translate-y-0.5 ${
                          active
                            ? 'bg-[#212128] border-[#FF4D2E] shadow-[0_8px_24px_rgba(255,77,46,0.12)]'
                            : 'bg-[#0b0b0e] border-white/[0.06] hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {active && <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D2E] shrink-0" />}
                            <span className="text-[12px] font-semibold text-zinc-100 truncate">{prof.name}</span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteProfile(prof.id);
                            }}
                            className="p-1 text-zinc-600 hover:text-[#FF4D2E] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Authentic Miniature 60% Keyboard Color Preview */}
                        <div className="bg-[#070709] border border-white/[0.05] rounded-lg p-2 space-y-1">
                          {miniRows.map((row, ri) => (
                            <div key={ri} className="flex gap-1">
                              {row.map((kid) => {
                                const c = prof.colors[kid] ?? [28, 28, 34];
                                return (
                                  <span
                                    key={kid}
                                    className="h-1.5 flex-1 rounded-[2px]"
                                    style={{ backgroundColor: rgbToHex(c) }}
                                  />
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </SwiperSlide>
                  );
                })}
              </Swiper>
            </div>
          )}

          {effectTab === 'firmware' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="hw-label block">DONANIMSAL FIRMWARE MODLARI (COL05 + COL06)</span>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Doğrudan K617 çipine yazılır — uygulama kapansa bile klavye bu efektle çalışır.
                  </p>
                </div>
                <Cpu className="w-4 h-4 text-zinc-500" />
              </div>

              <div className="grid grid-cols-2 gap-4 hw-well rounded-lg p-3.5">
                <HwSlider label="FW Hız (1 - 4)" valueText={`${fwSpeed}`} min={1} max={4} value={fwSpeed} onChange={setFwSpeed} />
                <HwSlider label="FW Parlaklık (1 - 4)" valueText={`${fwBright}`} min={1} max={4} value={fwBright} color="#E4E4E7" onChange={setFwBright} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {K617_FW_EFFECTS.map((fw) => (
                  <button
                    key={fw.id}
                    onClick={() => handleSendFirmware(fw.id, fw.name)}
                    className="px-3 py-2.5 rounded-lg text-[12px] font-medium bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.07] hover:border-[#FF4D2E]/60 text-zinc-200 transition cursor-pointer"
                  >
                    {fw.name}
                  </button>
                ))}
              </div>
              {fwNotice && <div className="text-[12px] text-emerald-400 font-medium">{fwNotice}</div>}
            </div>
          )}

          {effectTab === 'heatmap' && (
            <div className="space-y-4">
              <span className="hw-label block">YAZIM & OYUN PERFORMANS İSTATİSTİKLERİ</span>
              <div className="grid grid-cols-4 gap-3">
                <div className="hw-well rounded-lg p-3">
                  <span className="hw-label block">ANLIK WPM</span>
                  <div className="text-2xl font-mono font-semibold tnum text-white mt-1">{wpm}</div>
                </div>
                <div className="hw-well rounded-lg p-3">
                  <span className="hw-label block">ZİRVE WPM</span>
                  <div className="text-2xl font-mono font-semibold tnum text-[#FF4D2E] mt-1">{peakWpm}</div>
                </div>
                <div className="hw-well rounded-lg p-3">
                  <span className="hw-label block">APM (AKSİYON/DK)</span>
                  <div className="text-2xl font-mono font-semibold tnum text-zinc-200 mt-1">{apm}</div>
                </div>
                <div className="hw-well rounded-lg p-3">
                  <span className="hw-label block">TOPLAM BASIŞ</span>
                  <div className="text-2xl font-mono font-semibold tnum text-zinc-200 mt-1">{totalKeystrokes}</div>
                </div>
              </div>

              <div>
                <span className="hw-label block mb-2">EN ÇOK BASILAN TUŞLAR</span>
                {topKeys.length === 0 ? (
                  <div className="text-[12px] text-zinc-600 py-4">Veri toplamak için klavyede yazmaya başlayın...</div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {topKeys.map((tk) => (
                      <div key={tk.label} className="hw-well rounded-lg px-3 py-2 flex items-center justify-between">
                        <span className="text-[12px] font-mono font-bold text-white">{tk.label}</span>
                        <span className="text-[12px] font-mono tnum text-[#FF4D2E]">{tk.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right 4 cols: Colors, Speed, Brightness, Audio Sensitivity */}
        <div className="col-span-12 lg:col-span-4 hw-panel rounded-xl p-5 space-y-4">
          <span className="hw-label block">RENK & EFEKT AYARLARI</span>

          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Ana Renk', val: rgb.primaryColor, key: 'primaryColor' as const },
              { label: 'İkincil', val: rgb.secondaryColor, key: 'secondaryColor' as const },
              { label: 'Üçüncül', val: rgb.tertiaryColor, key: 'tertiaryColor' as const },
            ].map((c) => (
              <label
                key={c.key}
                className="hw-well rounded-lg p-2 flex flex-col items-center gap-1.5 cursor-pointer hover:border-white/20"
              >
                <span className="text-[10px] text-zinc-500">{c.label}</span>
                <input
                  type="color"
                  value={c.val}
                  onChange={(e) => update({ [c.key]: e.target.value })}
                  className="w-8 h-6 rounded cursor-pointer bg-transparent border-0"
                />
                <span className="text-[10px] font-mono text-zinc-400 uppercase">{c.val}</span>
              </label>
            ))}
          </div>

          <HwSlider label="Parlaklık" valueText={`${rgb.brightness}%`} min={0} max={100} value={rgb.brightness} onChange={(v) => update({ brightness: v })} />

          {isAudioMode ? (
            <div className="hw-well rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-400">Canlı Sistem Sesi (WASAPI)</span>
                <span className="font-mono tnum text-[#FF4D2E]">{Math.round(audioPeak * 100)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full bg-[#FF4D2E] transition-[width] duration-75"
                  style={{ width: `${Math.min(100, audioPeak * 100)}%` }}
                />
              </div>
              <HwSlider
                label="Ses Hassasiyeti"
                valueText={`${(rgb.audioSensitivity ?? 1.5).toFixed(1)}x`}
                min={3}
                max={45}
                value={Math.round((rgb.audioSensitivity ?? 1.5) * 10)}
                onChange={(v) => update({ audioSensitivity: v / 10 })}
              />
            </div>
          ) : (
            <HwSlider
              label="Animasyon Hızı"
              valueText={`${rgb.speed.toFixed(1)}x`}
              min={2}
              max={30}
              value={Math.round(rgb.speed * 10)}
              color="#E4E4E7"
              onChange={(v) => update({ speed: v / 10 })}
            />
          )}

          <div>
            <span className="hw-label block mb-1.5">DALGA YÖNÜ</span>
            <SegmentedControl
              compact
              value={rgb.direction}
              onChange={(d) => update({ direction: d })}
              options={[
                { value: 0, label: 'Sağ' },
                { value: 1, label: 'Sol' },
                { value: 2, label: 'Yukarı' },
                { value: 3, label: 'Aşağı' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
            <HwSlider label="FPS" valueText={`${rgb.targetFps}`} min={15} max={60} value={rgb.targetFps} color="#E4E4E7" onChange={(v) => update({ targetFps: v })} />
            <HwSlider
              label="Uyku (dk)"
              valueText={rgb.idleMinutes === 0 ? 'Kapalı' : `${rgb.idleMinutes}dk`}
              min={0}
              max={60}
              step={5}
              value={rgb.idleMinutes}
              color="#E4E4E7"
              onChange={(v) => update({ idleMinutes: v })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
