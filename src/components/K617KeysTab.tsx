import React, { useState } from 'react';
import { Plus, Trash2, Play, Square } from 'lucide-react';
import { ActionType, ControllerState, K617HotkeyBind, MacroDefinition } from '../types';
import { KEY_OPTIONS, QUICK_LAUNCH_PRESETS, vkToLabel } from '../constants';
import { HwSlider, HwSwitch } from './ui';

interface Props {
  state: ControllerState | null;
  binds: K617HotkeyBind[];
  macros: MacroDefinition[];
  onChangeBinds: (next: K617HotkeyBind[]) => void;
  onTestMacro: (macroId: number) => void;
  onStopAllMacros: () => void;
}

const TRIGGER_KEY_OPTIONS = [
  ...Array.from({ length: 12 }, (_, i) => ({ vk: 0x70 + i, label: `F${i + 1} (Fn+${i < 10 ? (i + 1) % 10 : i === 10 ? '-' : '='})` })),
  { vk: 0x14, label: 'CapsLock' },
  { vk: 0x5d, label: 'Menu Tuşu' },
  { vk: 0xa5, label: 'Sağ Alt' },
  { vk: 0xa3, label: 'Sağ Ctrl' },
  { vk: 0x09, label: 'Tab' },
  ...'ZXCVQERFGT'.split('').map((c) => ({ vk: c.charCodeAt(0), label: c })),
];

const K617_FN_GUIDE = [
  { combo: 'FN + 1 ... =', desc: 'F1 – F12 Fonksiyon Tuşları (Makro tetikleyiciler için ideal)' },
  { combo: 'FN + W / A / S / D', desc: 'Yön Tuşları (↑ / ← / ↓ / →)' },
  { combo: 'FN + Win', desc: 'Windows Tuşunu Kilitle / Aç (Oyun Modu)' },
  { combo: 'FN + Alt (Sağ)', desc: 'Klavyenin dahili RGB efektleri arasında geçiş' },
  { combo: 'FN + Space (3 sn)', desc: 'Klavye fabrika ayarlarına sıfırlama' },
  { combo: 'FN + [ / ] / ; / \'', desc: 'Insert / Home / Delete / End' },
];

export const K617KeysTab: React.FC<Props> = ({
  binds,
  macros,
  onChangeBinds,
  onTestMacro,
  onStopAllMacros,
}) => {
  const [selectedId, setSelectedId] = useState<string>(binds[0]?.id ?? '');

  const selected = binds.find((b) => b.id === selectedId) ?? binds[0] ?? null;

  const updateBind = (id: string, patch: Partial<K617HotkeyBind>) => {
    onChangeBinds(binds.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const addBind = () => {
    const firstMacro = macros[0];
    const item: K617HotkeyBind = {
      id: `kbind_${Date.now()}`,
      enabled: true,
      triggerVk: 0x79, // F10
      triggerLabel: 'F10 (Fn+0)',
      modCtrl: false,
      modAlt: false,
      modShift: false,
      actionType: firstMacro ? 4 : 1,
      vk1: firstMacro ? 0 : 0x20,
      vk2: 0,
      vk3: 0,
      label: firstMacro ? firstMacro.name : 'Space',
      turboHz: 0,
      macroId: firstMacro ? firstMacro.id : -1,
      launchTarget: '',
    };
    onChangeBinds([...binds, item]);
    setSelectedId(item.id);
  };

  const deleteBind = (id: string) => {
    const rem = binds.filter((b) => b.id !== id);
    onChangeBinds(rem);
    if (selectedId === id) setSelectedId(rem[0]?.id ?? '');
  };

  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="hw-label block">REDRAGON K617 · OTOMASYON & KISAYOL</span>
          <h2 className="text-lg font-semibold tracking-tight text-white mt-0.5">Klavye Makro Tetikleyicileri</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onStopAllMacros}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] border border-white/[0.08] hover:border-[#FF4D2E]/60 text-zinc-300 hover:text-white text-[12px] cursor-pointer transition"
          >
            <Square className="w-3 h-3 fill-current" />
            Döngüleri Durdur
          </button>
          <button
            onClick={addBind}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Kısayol
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">
        {/* Left 6 cols: Hotkey Trigger List */}
        <div className="col-span-12 lg:col-span-6 hw-panel rounded-xl p-4 space-y-2">
          <span className="hw-label px-1 block mb-2">AKTİF TETİKLEYİCİLER ({binds.length})</span>
          {binds.length === 0 ? (
            <div className="text-center py-14 text-[12px] text-zinc-600">
              Henüz klavye kısayolu yok. Sağ üstten ekleyin.
            </div>
          ) : (
            binds.map((b) => {
              const active = selected?.id === b.id;
              const mods = [b.modCtrl && 'Ctrl', b.modAlt && 'Alt', b.modShift && 'Shift'].filter(Boolean).join('+');
              const comboStr = mods ? `${mods} + ${b.triggerLabel}` : b.triggerLabel;
              return (
                <div
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-[#212127] border-white/25'
                      : 'bg-[#0b0b0d] border-white/[0.05] hover:border-white/15'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white font-semibold">
                        {comboStr}
                      </span>
                      {b.turboHz > 0 && (
                        <span className="text-[10px] font-mono text-[#FF4D2E]">{b.turboHz}Hz</span>
                      )}
                    </div>
                    <div className="text-[12px] text-zinc-300 mt-1 truncate">{b.label}</div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {b.actionType === 4 && b.macroId >= 0 && (
                      <button
                        onClick={() => onTestMacro(b.macroId)}
                        title="Test Et"
                        className="p-1.5 rounded bg-white/[0.05] hover:bg-white/[0.12] text-zinc-300 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                    )}
                    <div className="w-10">
                      <HwSwitch checked={b.enabled} onChange={(v) => updateBind(b.id, { enabled: v })} />
                    </div>
                    <button
                      onClick={() => deleteBind(b.id)}
                      className="p-1 text-zinc-600 hover:text-[#FF4D2E] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right 6 cols: Selected Hotkey Inspector */}
        <div className="col-span-12 lg:col-span-6 hw-panel rounded-xl p-5 space-y-4">
          {!selected ? (
            <div className="text-center py-16 text-[12px] text-zinc-500">Düzenlemek için soldan bir kısayol seçin.</div>
          ) : (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <span className="hw-label">TETİKLEYİCİ AYARLARI</span>
                <div className="w-28">
                  <HwSwitch
                    checked={selected.enabled}
                    onChange={(v) => updateBind(selected.id, { enabled: v })}
                    label={selected.enabled ? 'Aktif' : 'Pasif'}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <span className="hw-label block mb-1.5">TETİKLEYİCİ K617 TUŞU</span>
                  <select
                    value={selected.triggerVk}
                    onChange={(e) => {
                      const vk = Number(e.target.value);
                      const opt = TRIGGER_KEY_OPTIONS.find((o) => o.vk === vk);
                      updateBind(selected.id, { triggerVk: vk, triggerLabel: opt?.label ?? vkToLabel(vk, 1) });
                    }}
                    className="w-full bg-[#0b0b0d] border border-white/[0.08] rounded-lg px-3 py-2 text-[12px] text-white"
                  >
                    {TRIGGER_KEY_OPTIONS.map((o) => (
                      <option key={o.vk} value={o.vk}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3 hw-well rounded-lg p-3">
                  <HwSwitch checked={selected.modCtrl} onChange={(v) => updateBind(selected.id, { modCtrl: v })} label="Ctrl" />
                  <HwSwitch checked={selected.modAlt} onChange={(v) => updateBind(selected.id, { modAlt: v })} label="Alt" />
                  <HwSwitch checked={selected.modShift} onChange={(v) => updateBind(selected.id, { modShift: v })} label="Shift" />
                </div>

                <div>
                  <span className="hw-label block mb-1.5">EYLEM TÜRÜ</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(
                      [
                        { t: 4, label: 'Makro' },
                        { t: 1, label: 'Klavye' },
                        { t: 2, label: 'Fare' },
                        { t: 3, label: 'Medya' },
                        { t: 5, label: 'Uygulama' },
                      ] as { t: ActionType; label: string }[]
                    ).map(({ t, label }) => (
                      <button
                        key={t}
                        onClick={() => {
                          if (t === 4) {
                            const fm = macros[0];
                            updateBind(selected.id, { actionType: 4, macroId: fm ? fm.id : -1, label: fm ? fm.name : 'Makro' });
                          } else if (t === 1) updateBind(selected.id, { actionType: 1, vk1: 0x20, label: 'Space' });
                          else if (t === 2) updateBind(selected.id, { actionType: 2, vk1: 1, label: 'Sol Tık' });
                          else if (t === 3) updateBind(selected.id, { actionType: 3, vk1: 0xb3, label: 'Oynat / Duraklat' });
                          else if (t === 5)
                            updateBind(selected.id, { actionType: 5, launchTarget: 'spotify:', label: 'Spotify' });
                        }}
                        className={`py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition ${
                          selected.actionType === t
                            ? 'bg-[#232329] border-white/25 text-white'
                            : 'bg-[#0b0b0d] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {selected.actionType === 4 && (
                  <div className="hw-well rounded-lg p-3 space-y-1.5">
                    <span className="hw-label block">ÇALIŞTIRILACAK MAKRO</span>
                    <select
                      value={selected.macroId}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        const found = macros.find((m) => m.id === id);
                        updateBind(selected.id, { macroId: id, label: found ? found.name : 'Makro' });
                      }}
                      className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-2 text-[12px] text-white"
                    >
                      {macros.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} {m.toggleLoop ? '(Döngü)' : `(${m.steps.length} adım)`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(selected.actionType === 1 || selected.actionType === 2 || selected.actionType === 3) && (
                  <div className="hw-well rounded-lg p-3 space-y-3">
                    <select
                      value={selected.vk1}
                      onChange={(e) => {
                        const vk1 = Number(e.target.value);
                        updateBind(selected.id, { vk1, label: vkToLabel(vk1, selected.actionType) });
                      }}
                      className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-2 text-[12px] text-white"
                    >
                      {KEY_OPTIONS.filter((k) =>
                        selected.actionType === 2
                          ? k.category === 'mouse'
                          : selected.actionType === 3
                            ? k.category === 'media'
                            : k.category !== 'mouse' && k.category !== 'media'
                      ).map((k) => (
                        <option key={k.vk} value={k.vk}>
                          {k.label}
                        </option>
                      ))}
                    </select>

                    <HwSlider
                      label="Turbo / Seri Tekrar"
                      valueText={selected.turboHz === 0 ? 'Kapalı' : `${selected.turboHz} Hz`}
                      min={0}
                      max={30}
                      value={selected.turboHz}
                      onChange={(v) => updateBind(selected.id, { turboHz: v })}
                    />
                  </div>
                )}

                {selected.actionType === 5 && (
                  <div className="hw-well rounded-lg p-3 space-y-2">
                    <input
                      type="text"
                      value={selected.launchTarget}
                      onChange={(e) =>
                        updateBind(selected.id, { launchTarget: e.target.value, label: e.target.value.slice(0, 24) || 'Başlat' })
                      }
                      className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] font-mono text-white"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_LAUNCH_PRESETS.map((pr) => (
                        <button
                          key={pr.label}
                          onClick={() => updateBind(selected.id, { launchTarget: pr.target, label: pr.label })}
                          className="text-[11px] px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 cursor-pointer"
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Redragon K617 60% FN Layer Cheat Sheet */}
      <div className="hw-panel rounded-xl p-5">
        <span className="hw-label block mb-3">REDRAGON K617 FIZZ · 60% FN KATMAN REHBERİ</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {K617_FN_GUIDE.map((item) => (
            <div key={item.combo} className="hw-well rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] font-mono font-semibold text-white">{item.combo}</div>
              <div className="text-[11px] text-zinc-500 mt-0.5">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
