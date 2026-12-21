import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Pagination, Mousewheel } from 'swiper/modules';
import { Save, Trash2, RotateCcw } from 'lucide-react';
import { ControllerState, K617ProfileItem, K617RgbSettings } from '../types';
import {
  K617_COLOR_SWATCHES,
  K617_EFFECTS,
  K617_FW_EFFECTS,
  K617_KEYS,
  hexToRgb,
  rgbToHex,
} from '../k617Constants';
import { HwSlider, HwSwitch, SegmentedControl } from './ui';

interface Props {
  state: ControllerState | null;
  rgb: K617RgbSettings;
  onChange: (next: K617RgbSettings) => void;
  viewMode: 'rgb' | 'heatmap';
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
  viewMode,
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
  const [section, setSection] = useState<'effects' | 'profiles' | 'firmware'>('effects');
  const [effectFilter, setEffectFilter] = useState<'all' | 'sync' | 'ambient' | 'reactive' | 'special'>('all');
  const [fwSpeed, setFwSpeed] = useState(3);
  const [fwBright, setFwBright] = useState(4);
  const [fwNotice, setFwNotice] = useState('');
  const panelRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (!panelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(panelRef.current, {
        opacity: 0,
        y: 6,
        duration: 0.24,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, panelRef);
    return () => ctx.revert();
  }, [section, effectFilter]);

  const paintKey = (keyId: string) => {
    update({ mode: 2, perKey: { ...rgb.perKey, [keyId]: hexToRgb(brushColor) } });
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
      setFwNotice(`${label} klavye belleğine kaydedildi`);
      setTimeout(() => setFwNotice(''), 2600);
    }
  };

  const maxCount = Math.max(1, ...keyCounts);
  const topKeys = K617_KEYS.map((k) => ({ label: k.label, count: keyCounts[k.index] || 0 }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const getKeyPreviewColor = (keyId: string, keyIdx: number): string => {
    if (viewMode === 'heatmap') return heatToColor((keyCounts[keyIdx] || 0) / maxCount);
    if (rgb.mode === 23) return '#111114';
    if (rgb.mode === 2) return rgbToHex(rgb.perKey[keyId] ?? [255, 77, 46]);
    if (rgb.mode === 1) return rgb.primaryColor;
    if (rgb.mode === 12 || rgb.mode === 20) return '#22C55E';
    if (rgb.mode === 13) return '#FF6B00';
    if (rgb.mode === 16) return '#34D399';
    if (rgb.mode === 17) return '#38BDF8';
    return rgb.primaryColor;
  };

  const isAudioMode = rgb.mode === 24 || rgb.mode === 25 || rgb.mode === 26;
  const audioPeak = state?.kbd?.audioPeak ?? 0;
  const filteredEffects =
    effectFilter === 'all' ? K617_EFFECTS : K617_EFFECTS.filter((e) => e.group === effectFilter || (effectFilter === 'sync' && e.group === 'basic'));

  return (
    <div className="space-y-6 pb-8">
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-white">
            {viewMode === 'heatmap' ? 'Isı Haritası & WPM' : 'Aydınlatma & Profiller'}
          </h1>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            {viewMode === 'heatmap'
              ? 'Redragon K617 üzerinde en sık kullanılan tuşlar ve canlı yazım hızı'
              : 'Tuşlara tıklayıp sürükleyerek boyayın veya 28 canlı efektten (Sistem Barı dahil) birini seçin'}
          </p>
        </div>

        {viewMode === 'heatmap' ? (
          <button
            onClick={onResetHeatmap}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1c1c22] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Verileri Sıfırla
          </button>
        ) : (
          <SegmentedControl
            value={section}
            onChange={setSection}
            options={[
              { value: 'effects', label: 'Efektler' },
              { value: 'profiles', label: `Profiller (${profiles.length})` },
              { value: 'firmware', label: 'Donanım FW' },
            ]}
          />
        )}
      </div>

      {/* Machined Anodized 60% Redragon K617 Keyboard Deck */}
      <div className="hw-panel rounded-2xl p-5 space-y-4">
        {viewMode === 'rgb' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-[#0a0a0c] border border-white/[0.06] rounded-lg px-2 py-1">
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => setBrushColor(e.target.value)}
                  title="Fırça Rengi"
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
              <span className="text-[11px] text-zinc-500 hidden sm:inline">Boyama fırçası</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => paintZone(['w', 'a', 's', 'd'], brushColor)}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0a0a0c] hover:bg-[#1a1a20] border border-white/[0.06] text-zinc-300 cursor-pointer"
              >
                WASD
              </button>
              <button
                onClick={() => paintZone(['1', '2', '3', '4', '5'], brushColor)}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0a0a0c] hover:bg-[#1a1a20] border border-white/[0.06] text-zinc-300 cursor-pointer"
              >
                1–5
              </button>
              <button
                onClick={() => fillAll(brushColor)}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0a0a0c] hover:bg-[#1a1a20] border border-white/[0.06] text-zinc-300 cursor-pointer"
              >
                Tümünü Boya
              </button>
              <button
                onClick={() => fillAll('#000000')}
                title="LED'leri temizle"
                className="p-1.5 rounded-md bg-[#0a0a0c] hover:bg-[#1a1a20] border border-white/[0.06] text-zinc-500 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Realistic Beveled 60% Aluminum Case & PBT Keycaps */}
        <div className="bg-gradient-to-b from-[#17171c] to-[#0d0d10] p-2.5 rounded-2xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_36px_rgba(0,0,0,0.65)]">
          <div className="bg-[#070709] rounded-xl p-2.5 space-y-1.5 border border-black/80">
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
                        if (viewMode === 'heatmap') return;
                        setPainting(true);
                        paintKey(k.id);
                      }}
                      onMouseEnter={() => {
                        if (viewMode !== 'heatmap' && painting) paintKey(k.id);
                      }}
                      style={{
                        flexGrow: k.w,
                        flexBasis: 0,
                        borderColor: pressed ? '#ffffff' : isDim ? 'rgba(255,255,255,0.07)' : `${ledColor}66`,
                        boxShadow: pressed
                          ? `0 0 14px ${ledColor}`
                          : isDim
                            ? 'inset 0 1px 0 rgba(255,255,255,0.05), 0 2px 4px rgba(0,0,0,0.6)'
                            : `inset 0 -2px 0 ${ledColor}, 0 0 12px ${ledColor}26, 0 2px 4px rgba(0,0,0,0.6)`,
                      }}
                      className={`k617-keycap h-12 rounded-[7px] border flex flex-col items-center justify-center relative transition-transform duration-75 cursor-pointer select-none ${
                        pressed ? 'translate-y-[1px] scale-[0.97]' : ''
                      }`}
                    >
                      <span
                        className="text-[10.5px] font-mono font-semibold leading-none tracking-tight"
                        style={{ color: isDim ? '#52525b' : ledColor }}
                      >
                        {k.label}
                      </span>
                      {viewMode === 'heatmap' ? (
                        <span className="text-[8.5px] font-mono tnum text-zinc-400 mt-1 leading-none">
                          {count > 0 ? count : ''}
                        </span>
                      ) : (
                        k.sub && <span className="text-[8px] font-mono text-zinc-600 mt-1 leading-none">{k.sub}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mode Content */}
      {viewMode === 'heatmap' ? (
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-12 lg:col-span-7 hw-panel rounded-2xl p-5">
            <h3 className="text-[13px] font-semibold text-zinc-100 mb-4">Canlı Performans</h3>
            <div className="grid grid-cols-4 gap-3">
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">ANLIK WPM</span>
                <div className="text-2xl font-mono font-semibold tnum text-white mt-1">{wpm}</div>
              </div>
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">ZİRVE WPM</span>
                <div className="text-2xl font-mono font-semibold tnum text-[#FF4D2E] mt-1">{peakWpm}</div>
              </div>
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">APM</span>
                <div className="text-2xl font-mono font-semibold tnum text-zinc-200 mt-1">{apm}</div>
              </div>
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">TOPLAM</span>
                <div className="text-2xl font-mono font-semibold tnum text-zinc-200 mt-1">{totalKeystrokes}</div>
              </div>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5 hw-panel rounded-2xl p-5">
            <h3 className="text-[13px] font-semibold text-zinc-100 mb-4">En Sık Basılan Tuşlar</h3>
            {topKeys.length === 0 ? (
              <p className="text-[12px] text-zinc-500 py-6">Veri toplamak için klavyede yazmaya başlayın.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {topKeys.map((tk) => (
                  <div key={tk.label} className="hw-well rounded-lg px-3 py-2 flex items-center justify-between">
                    <span className="text-[12px] font-mono font-semibold text-white">{tk.label}</span>
                    <span className="text-[12px] font-mono tnum text-[#FF4D2E]">{tk.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-5">
          {/* Left 8 cols: Filtered Clean Effects / Swiper Profiles / Firmware */}
          <div ref={panelRef} className="col-span-12 lg:col-span-8 hw-panel rounded-2xl p-5 space-y-4">
            {section === 'effects' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-zinc-100">Efekt Kütüphanesi</h3>
                  <SegmentedControl
                    compact
                    value={effectFilter}
                    onChange={setEffectFilter}
                    options={[
                      { value: 'all', label: 'Tümü' },
                      { value: 'sync', label: 'Ses & Ekran' },
                      { value: 'ambient', label: 'Ortam' },
                      { value: 'reactive', label: 'Reaktif' },
                      { value: 'special', label: 'Özel' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredEffects.map((eff) => {
                    const active = rgb.mode === eff.id;
                    return (
                      <button
                        key={eff.id}
                        onClick={() => update({ mode: eff.id })}
                        className={`px-3.5 py-2.5 rounded-xl text-[12px] font-medium border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#1d1d23] border-[#FF4D2E] text-white'
                            : 'bg-[#0a0a0c] border-white/[0.05] text-zinc-400 hover:text-zinc-100 hover:border-white/15'
                        }`}
                      >
                        <span className="truncate">{eff.name}</span>
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D2E] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {section === 'profiles' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-zinc-100">Kayıtlı Profiller</h3>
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
                  slidesPerView={1.5}
                  freeMode={{ enabled: true, momentumRatio: 0.45 }}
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
                          className={`p-3.5 rounded-xl border cursor-pointer transition flex flex-col justify-between gap-3 ${
                            active
                              ? 'bg-[#1d1d23] border-[#FF4D2E]'
                              : 'bg-[#0a0a0c] border-white/[0.06] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] font-semibold text-zinc-100 truncate">{prof.name}</span>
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
                          <div className="bg-[#060608] border border-white/[0.05] rounded-lg p-2 space-y-1">
                            {miniRows.map((row, ri) => (
                              <div key={ri} className="flex gap-1">
                                {row.map((kid) => (
                                  <span
                                    key={kid}
                                    className="h-1.5 flex-1 rounded-[2px]"
                                    style={{ backgroundColor: rgbToHex(prof.colors[kid] ?? [28, 28, 34]) }}
                                  />
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      </SwiperSlide>
                    );
                  })}
                </Swiper>
              </>
            )}

            {section === 'firmware' && (
              <>
                <div>
                  <h3 className="text-[13px] font-semibold text-zinc-100">Donanımsal Firmware Efektleri</h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Doğrudan K617 belleğine yazılır — uygulama kapansa bile çalışmaya devam eder.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4 hw-well rounded-xl p-3.5">
                  <HwSlider label="Hız (1–4)" valueText={`${fwSpeed}`} min={1} max={4} value={fwSpeed} onChange={setFwSpeed} />
                  <HwSlider label="Parlaklık (1–4)" valueText={`${fwBright}`} min={1} max={4} value={fwBright} color="#E4E4E7" onChange={setFwBright} />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {K617_FW_EFFECTS.map((fw) => (
                    <button
                      key={fw.id}
                      onClick={() => handleSendFirmware(fw.id, fw.name)}
                      className="px-3 py-2.5 rounded-xl text-[12px] font-medium bg-[#0a0a0c] hover:bg-[#1a1a20] border border-white/[0.06] hover:border-[#FF4D2E]/60 text-zinc-200 transition cursor-pointer"
                    >
                      {fw.name}
                    </button>
                  ))}
                </div>
                {fwNotice && <div className="text-[12px] text-emerald-400 font-medium">{fwNotice}</div>}
              </>
            )}
          </div>

          {/* Right 4 cols: Calm Parameter Controls */}
          <div className="col-span-12 lg:col-span-4 hw-panel rounded-2xl p-5 space-y-4">
            <h3 className="text-[13px] font-semibold text-zinc-100">Renk & Hız</h3>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Ana', val: rgb.primaryColor, key: 'primaryColor' as const },
                { label: 'İkincil', val: rgb.secondaryColor, key: 'secondaryColor' as const },
                { label: 'Üçüncül', val: rgb.tertiaryColor, key: 'tertiaryColor' as const },
              ].map((c) => (
                <label
                  key={c.key}
                  className="hw-well rounded-xl p-2 flex flex-col items-center gap-1 cursor-pointer hover:border-white/20"
                >
                  <span className="text-[10px] text-zinc-500">{c.label}</span>
                  <input
                    type="color"
                    value={c.val}
                    onChange={(e) => update({ [c.key]: e.target.value })}
                    className="w-7 h-5 rounded cursor-pointer bg-transparent border-0"
                  />
                </label>
              ))}
            </div>

            <HwSlider label="Parlaklık" valueText={`${rgb.brightness}%`} min={0} max={100} value={rgb.brightness} onChange={(v) => update({ brightness: v })} />

            {isAudioMode ? (
              <div className="hw-well rounded-xl p-3 space-y-2">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">WASAPI Sistem Sesi</span>
                  <span className="font-mono tnum text-[#FF4D2E]">{Math.round(audioPeak * 100)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full bg-[#FF4D2E] transition-[width] duration-75" style={{ width: `${Math.min(100, audioPeak * 100)}%` }} />
                </div>
                <HwSlider
                  label="Hassasiyet"
                  valueText={`${(rgb.audioSensitivity ?? 1.5).toFixed(1)}x`}
                  min={3}
                  max={45}
                  value={Math.round((rgb.audioSensitivity ?? 1.5) * 10)}
                  onChange={(v) => update({ audioSensitivity: v / 10 })}
                />
              </div>
            ) : (
              <HwSlider
                label="Hız"
                valueText={`${rgb.speed.toFixed(1)}x`}
                min={2}
                max={30}
                value={Math.round(rgb.speed * 10)}
                color="#E4E4E7"
                onChange={(v) => update({ speed: v / 10 })}
              />
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-zinc-400">Yön</span>
              <SegmentedControl
                compact
                value={rgb.direction}
                onChange={(d) => update({ direction: d })}
                options={[
                  { value: 0, label: '→' },
                  { value: 1, label: '←' },
                  { value: 2, label: '↑' },
                  { value: 3, label: '↓' },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.05]">
              <HwSlider label="FPS" valueText={`${rgb.targetFps}`} min={15} max={60} value={rgb.targetFps} color="#E4E4E7" onChange={(v) => update({ targetFps: v })} />
              <HwSlider
                label="Uyku"
                valueText={rgb.idleMinutes === 0 ? 'Yok' : `${rgb.idleMinutes}dk`}
                min={0}
                max={60}
                step={5}
                value={rgb.idleMinutes}
                color="#E4E4E7"
                onChange={(v) => update({ idleMinutes: v })}
              />
            </div>

            {/* Smart Status LEDs */}
            <div className="pt-3 border-t border-white/[0.05] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="hw-label">AKILLI DURUM LED'LERİ</span>
                <span className="text-[10px] text-zinc-500">Üst katman</span>
              </div>
              <HwSwitch
                checked={rgb.statusCaps ?? true}
                onChange={(statusCaps) => update({ statusCaps })}
                label="CapsLock → CAPS"
                sublabel="Aktifken CAPS tuşu parlak kırmızı yanar"
              />
              <HwSwitch
                checked={rgb.statusDesk ?? true}
                onChange={(statusDesk) => update({ statusDesk })}
                label="PC Kontrol → ESC"
                sublabel="Kol PC modundayken ESC turuncu uyarır"
              />
              <HwSwitch
                checked={rgb.statusMacro ?? true}
                onChange={(statusMacro) => update({ statusMacro })}
                label="Makro Döngüsü → FN"
                sublabel="Döngü makrosu çalışırken FN yanıp söner"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
