import React, { useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Pagination, Mousewheel } from 'swiper/modules';
import { Plus, Copy, Trash2, RotateCcw } from 'lucide-react';
import { ActionType, ButtonBinding, ControllerState, MacroDefinition, Profile } from '../types';
import { BUTTONS, EMPTY_BINDING, KEY_OPTIONS, MODIFIER_OPTIONS, QUICK_LAUNCH_PRESETS, vkToLabel } from '../constants';
import { HwSlider, HwSwitch } from './ui';

interface Props {
  state: ControllerState | null;
  profiles: Profile[];
  activeProfile: Profile;
  macros: MacroDefinition[];
  onSelectProfile: (id: string) => void;
  onUpdateProfile: (profile: Profile) => void;
  onCreateProfile: () => void;
  onDuplicateProfile: (profile: Profile) => void;
  onDeleteProfile: (id: string) => void;
}

export const RemapTab: React.FC<Props> = ({
  state,
  profiles,
  activeProfile,
  macros,
  onSelectProfile,
  onUpdateProfile,
  onCreateProfile,
  onDuplicateProfile,
  onDeleteProfile,
}) => {
  const [selectedBtnIdx, setSelectedBtnIdx] = useState<number>(10);

  const selectedMeta = BUTTONS.find((b) => b.index === selectedBtnIdx) ?? BUTTONS[0];
  const currentBind: ButtonBinding = activeProfile.bindings[selectedBtnIdx] ?? { ...EMPTY_BINDING };

  const saveBind = (next: ButtonBinding) => {
    const nextBindings = { ...activeProfile.bindings };
    if (next.actionType === 0 && next.turboHz === 0) {
      delete nextBindings[selectedBtnIdx];
    } else {
      nextBindings[selectedBtnIdx] = next;
    }
    onUpdateProfile({ ...activeProfile, bindings: nextBindings });
  };

  const buildKeyLabel = (vk1: number, vk2: number, vk3: number) => {
    const parts: string[] = [];
    if (vk3 > 0) parts.push(vkToLabel(vk3, 1));
    if (vk2 > 0) parts.push(vkToLabel(vk2, 1));
    if (vk1 > 0) parts.push(vkToLabel(vk1, 1));
    return parts.join(' + ') || 'Tuş Seç';
  };

  const isBtnLivePressed = (mask: number, idx: number) => {
    if (!state?.connected) return false;
    if (idx === 14) return (state.proc.lt ?? 0) >= 0.5;
    if (idx === 15) return (state.proc.rt ?? 0) >= 0.5;
    return (state.buttons & mask) !== 0;
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Profiles Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="hw-label block">PROFİL & GİRDİ EŞLEME</span>
          <h2 className="text-lg font-semibold tracking-tight text-white mt-0.5">Tuş Atamaları & Profiller</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onCreateProfile}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Profil
          </button>
          <button
            onClick={() => onDuplicateProfile(activeProfile)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] border border-white/[0.08] hover:border-white/20 text-zinc-300 text-[12px] transition cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Kopyala
          </button>
          {profiles.length > 1 && (
            <button
              onClick={() => onDeleteProfile(activeProfile.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] border border-white/[0.08] hover:border-[#FF4D2E]/50 text-zinc-400 hover:text-[#FF4D2E] text-[12px] transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Sil
            </button>
          )}
        </div>
      </div>

      {/* Profiles Strip (Swiper Deck) */}
      <div className="hw-panel rounded-xl p-4 space-y-4">
        <Swiper
          modules={[FreeMode, Pagination, Mousewheel]}
          spaceBetween={10}
          slidesPerView={1.5}
          freeMode={{ enabled: true, momentumRatio: 0.45 }}
          mousewheel={{ forceToAxis: true }}
          pagination={{ clickable: true }}
          breakpoints={{
            640: { slidesPerView: 2.5 },
            1024: { slidesPerView: 3.6 },
          }}
          className="studio-swiper"
        >
          {profiles.map((p) => {
            const active = p.id === activeProfile.id;
            const bindCount = Object.keys(p.bindings).length;
            return (
              <SwiperSlide key={p.id}>
                <button
                  onClick={() => onSelectProfile(p.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                    active
                      ? 'bg-[#1f1f26] border-[#FF4D2E] shadow-[0_8px_20px_rgba(255,77,46,0.1)]'
                      : 'bg-[#0b0b0e] border-white/[0.05] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-zinc-100 truncate">{p.name}</span>
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D2E] shrink-0" />}
                  </div>
                  <div className="text-[11px] font-mono tnum text-zinc-500 mt-1.5">
                    {bindCount} atama · ÖB %{Math.round(p.tuning.rInner * 100)}
                  </div>
                </button>
              </SwiperSlide>
            );
          })}
        </Swiper>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-white/[0.06]">
          <input
            type="text"
            value={activeProfile.name}
            onChange={(e) => onUpdateProfile({ ...activeProfile, name: e.target.value })}
            placeholder="Profil adı"
            className="hw-well rounded-lg px-3 py-2 text-[12px] text-zinc-100 focus:outline-none focus:border-white/25"
          />
          <input
            type="text"
            value={activeProfile.description}
            onChange={(e) => onUpdateProfile({ ...activeProfile, description: e.target.value })}
            placeholder="Kısa açıklama"
            className="hw-well rounded-lg px-3 py-2 text-[12px] text-zinc-300 focus:outline-none focus:border-white/25"
          />
        </div>
      </div>

      {/* Main Split: Button Matrix + Inspector */}
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 lg:col-span-7 hw-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <span className="hw-label">TUŞ MATRİSİ</span>
            <button
              onClick={() => onUpdateProfile({ ...activeProfile, bindings: {} })}
              className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-200 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Tümünü Temizle
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {BUTTONS.map((btn) => {
              const bind = activeProfile.bindings[btn.index];
              const isSelected = btn.index === selectedBtnIdx;
              const pressed = isBtnLivePressed(btn.mask, btn.index);
              const hasBind = bind && bind.actionType !== 0;

              return (
                <button
                  key={btn.index}
                  onClick={() => setSelectedBtnIdx(btn.index)}
                  className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#212127] border-white/30'
                      : pressed
                        ? 'bg-[#FF4D2E]/15 border-[#FF4D2E]'
                        : hasBind
                          ? 'bg-[#151519] border-white/[0.11] hover:border-white/20'
                          : 'bg-[#0b0b0d] border-white/[0.05] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`inline-flex items-center justify-center min-w-7 h-6 px-1.5 rounded text-[11px] font-mono font-bold ${
                        pressed ? 'bg-[#FF4D2E] text-black' : 'bg-white/[0.07] text-zinc-200'
                      }`}
                    >
                      {btn.shortName}
                    </span>
                    {bind?.turboHz ? (
                      <span className="text-[10px] font-mono tnum text-[#FF4D2E]">{bind.turboHz}Hz</span>
                    ) : null}
                  </div>
                  <div
                    className={`text-[11px] truncate font-medium ${
                      hasBind ? 'text-white' : 'text-zinc-500'
                    }`}
                  >
                    {hasBind ? bind.label : 'Varsayılan'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Inspector */}
        <div className="col-span-12 lg:col-span-5 hw-panel rounded-xl p-5 flex flex-col gap-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <div>
              <span className="hw-label block">SEÇİLİ TUŞ</span>
              <h3 className="text-[15px] font-semibold text-white mt-0.5">{selectedMeta.name}</h3>
            </div>
            <button
              onClick={() => saveBind({ ...EMPTY_BINDING })}
              className="text-[11px] px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 cursor-pointer transition"
            >
              Sıfırla
            </button>
          </div>

          <div>
            <span className="hw-label block mb-2">EYLEM TÜRÜ</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { t: 0, label: 'Varsayılan' },
                  { t: 1, label: 'Klavye' },
                  { t: 2, label: 'Fare' },
                  { t: 3, label: 'Medya' },
                  { t: 4, label: 'Makro' },
                  { t: 5, label: 'Uygulama' },
                ] as { t: ActionType; label: string }[]
              ).map(({ t, label }) => (
                <button
                  key={t}
                  onClick={() => {
                    if (t === 0) saveBind({ ...EMPTY_BINDING });
                    else if (t === 1)
                      saveBind({ ...currentBind, actionType: 1, vk1: 0x20, vk2: 0, vk3: 0, label: 'Space' });
                    else if (t === 2)
                      saveBind({ ...currentBind, actionType: 2, vk1: 1, vk2: 0, vk3: 0, label: 'Sol Tık' });
                    else if (t === 3)
                      saveBind({ ...currentBind, actionType: 3, vk1: 0xb3, vk2: 0, vk3: 0, label: 'Oynat / Duraklat' });
                    else if (t === 4) {
                      const first = macros[0];
                      saveBind({
                        ...currentBind,
                        actionType: 4,
                        macroId: first ? first.id : -1,
                        label: first ? first.name : 'Makro Yok',
                      });
                    } else if (t === 5)
                      saveBind({
                        ...currentBind,
                        actionType: 5,
                        launchTarget: 'steam://open/bigpicture',
                        label: 'Steam Big Picture',
                      });
                  }}
                  className={`py-2 rounded-lg text-[12px] font-medium border transition cursor-pointer ${
                    currentBind.actionType === t
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#0b0b0d] border-white/[0.05] text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {currentBind.actionType === 1 && (
            <div className="hw-well rounded-lg p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <span className="hw-label block mb-1.5">DEĞİŞTİRİCİ 1</span>
                  <select
                    value={currentBind.vk3}
                    onChange={(e) => {
                      const vk3 = Number(e.target.value);
                      saveBind({ ...currentBind, vk3, label: buildKeyLabel(currentBind.vk1, currentBind.vk2, vk3) });
                    }}
                    className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] text-zinc-100"
                  >
                    {MODIFIER_OPTIONS.map((m) => (
                      <option key={m.vk} value={m.vk}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="hw-label block mb-1.5">DEĞİŞTİRİCİ 2</span>
                  <select
                    value={currentBind.vk2}
                    onChange={(e) => {
                      const vk2 = Number(e.target.value);
                      saveBind({ ...currentBind, vk2, label: buildKeyLabel(currentBind.vk1, vk2, currentBind.vk3) });
                    }}
                    className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] text-zinc-100"
                  >
                    {MODIFIER_OPTIONS.map((m) => (
                      <option key={m.vk} value={m.vk}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <span className="hw-label block mb-1.5">ANA TUŞ</span>
                <select
                  value={currentBind.vk1}
                  onChange={(e) => {
                    const vk1 = Number(e.target.value);
                    saveBind({ ...currentBind, vk1, label: buildKeyLabel(vk1, currentBind.vk2, currentBind.vk3) });
                  }}
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] text-zinc-100"
                >
                  {KEY_OPTIONS.filter((k) => k.category !== 'mouse' && k.category !== 'media').map((k) => (
                    <option key={k.vk} value={k.vk}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {currentBind.actionType === 2 && (
            <div className="hw-well rounded-lg p-3 grid grid-cols-2 gap-2">
              {KEY_OPTIONS.filter((k) => k.category === 'mouse').map((m) => (
                <button
                  key={m.vk}
                  onClick={() => saveBind({ ...currentBind, vk1: m.vk, label: m.label })}
                  className={`py-2 rounded-md text-[12px] border cursor-pointer transition ${
                    currentBind.vk1 === m.vk
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#141417] border-white/[0.05] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {currentBind.actionType === 3 && (
            <div className="hw-well rounded-lg p-3 grid grid-cols-2 gap-2">
              {KEY_OPTIONS.filter((k) => k.category === 'media').map((m) => (
                <button
                  key={m.vk}
                  onClick={() => saveBind({ ...currentBind, vk1: m.vk, label: m.label })}
                  className={`py-2 px-2 rounded-md text-[12px] border cursor-pointer transition ${
                    currentBind.vk1 === m.vk
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#141417] border-white/[0.05] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {currentBind.actionType === 4 && (
            <div className="hw-well rounded-lg p-3.5 space-y-2">
              <span className="hw-label block">MAKRO SEÇİMİ</span>
              {macros.length === 0 ? (
                <p className="text-[12px] text-zinc-500">Makro Stüdyosu sekmesinden yeni makro ekleyin.</p>
              ) : (
                <select
                  value={currentBind.macroId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    const found = macros.find((m) => m.id === id);
                    saveBind({ ...currentBind, macroId: id, label: found ? found.name : 'Makro' });
                  }}
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-2 text-[12px] text-zinc-100"
                >
                  {macros.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.steps.length} adım)
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {currentBind.actionType === 5 && (
            <div className="hw-well rounded-lg p-3.5 space-y-2.5">
              <span className="hw-label block">KOMUT VEYA URL</span>
              <input
                type="text"
                value={currentBind.launchTarget}
                onChange={(e) =>
                  saveBind({ ...currentBind, launchTarget: e.target.value, label: e.target.value.slice(0, 22) || 'Başlat' })
                }
                placeholder="steam://open/bigpicture"
                className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] font-mono text-zinc-100"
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

          {currentBind.actionType > 0 && currentBind.actionType <= 3 && (
            <div className="hw-well rounded-lg p-3.5 space-y-3">
              <HwSlider
                label="Turbo / Seri Atış"
                valueText={currentBind.turboHz === 0 ? 'Kapalı' : `${currentBind.turboHz} Hz`}
                min={0}
                max={30}
                value={currentBind.turboHz}
                onChange={(v) => saveBind({ ...currentBind, turboHz: v })}
              />
              {currentBind.turboHz > 0 && (
                <HwSwitch
                  checked={currentBind.turboToggle}
                  onChange={(v) => saveBind({ ...currentBind, turboToggle: v })}
                  label="Bas-Bırak Kilidi"
                  sublabel="Tek basışta sürekli ateşler"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
