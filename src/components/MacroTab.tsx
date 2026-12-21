import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Play, Circle, Square } from 'lucide-react';
import { MacroDefinition, MacroStep } from '../types';
import { KEY_OPTIONS, vkToLabel } from '../constants';
import { HwSwitch } from './ui';

interface Props {
  macros: MacroDefinition[];
  onChangeMacros: (macros: MacroDefinition[]) => void;
  onTestMacro: (macroId: number) => void;
  onStopAllMacros: () => void;
}

export const MacroTab: React.FC<Props> = ({ macros, onChangeMacros, onTestMacro, onStopAllMacros }) => {
  const [selectedId, setSelectedId] = useState<number>(macros[0]?.id ?? 0);
  const [recording, setRecording] = useState(false);
  const lastRecTime = useRef<number>(0);

  const [newStepType, setNewStepType] = useState<1 | 2 | 3 | 4 | 5 | 6>(3);
  const [newStepVk, setNewStepVk] = useState<number>(0x20);
  const [newStepDelay, setNewStepDelay] = useState<number>(40);
  const [newStepText, setNewStepText] = useState<string>('GG WP!');

  const selected = macros.find((m) => m.id === selectedId) ?? macros[0] ?? null;

  const updateSelected = (patch: Partial<MacroDefinition>) => {
    if (!selected) return;
    onChangeMacros(macros.map((m) => (m.id === selected.id ? { ...m, ...patch } : m)));
  };

  useEffect(() => {
    if (!recording || !selected) return;
    lastRecTime.current = performance.now();

    const handleKey = (e: KeyboardEvent, down: boolean) => {
      if (e.repeat) return;
      e.preventDefault();
      const now = performance.now();
      const dt = Math.min(3000, Math.max(10, Math.round(now - lastRecTime.current)));
      lastRecTime.current = now;

      const vk = e.keyCode || e.which;
      if (!vk) return;
      const step: MacroStep = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        stepType: down ? 1 : 2,
        vk,
        label: `${vkToLabel(vk, 1)} · ${down ? 'Bas' : 'Bırak'}`,
        delayMs: dt,
      };
      onChangeMacros(
        macros.map((m) => (m.id === selected.id ? { ...m, steps: [...m.steps, step] } : m))
      );
    };

    const onDown = (e: KeyboardEvent) => handleKey(e, true);
    const onUp = (e: KeyboardEvent) => handleKey(e, false);

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [recording, selected, macros, onChangeMacros]);

  const handleCreateMacro = () => {
    const nextId = macros.reduce((max, m) => Math.max(max, m.id), -1) + 1;
    const created: MacroDefinition = {
      id: nextId,
      name: `Makro ${nextId + 1}`,
      repeatCount: 1,
      toggleLoop: false,
      steps: [],
    };
    onChangeMacros([...macros, created]);
    setSelectedId(nextId);
  };

  const handleDeleteMacro = (id: number) => {
    const remaining = macros.filter((m) => m.id !== id);
    onChangeMacros(remaining);
    if (selectedId === id && remaining.length > 0) setSelectedId(remaining[0].id);
  };

  const handleAddStep = () => {
    if (!selected) return;
    let label = '';
    if (newStepType === 5) label = `Bekle ${newStepDelay} ms`;
    else if (newStepType === 6) label = `Yaz: ${newStepText}`;
    else if (newStepType === 4) label = `Fare · ${vkToLabel(newStepVk, 2)}`;
    else {
      const actionWord = newStepType === 1 ? 'Bas' : newStepType === 2 ? 'Bırak' : 'Tıkla';
      label = `${vkToLabel(newStepVk, 1)} · ${actionWord}`;
    }
    const step: MacroStep = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stepType: newStepType,
      vk: newStepType === 5 || newStepType === 6 ? 0 : newStepVk,
      label,
      delayMs: newStepDelay,
      text: newStepType === 6 ? newStepText : undefined,
    };
    updateSelected({ steps: [...selected.steps, step] });
  };

  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="hw-label block">ORTAK OTOMASYON · SHOOTER III & K617</span>
          <h2 className="text-lg font-semibold tracking-tight text-white mt-0.5">Makro Stüdyosu</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onStopAllMacros}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] border border-white/[0.08] hover:border-[#FF4D2E]/60 text-zinc-300 text-[12px] cursor-pointer transition"
          >
            <Square className="w-3 h-3 fill-current" />
            Döngüleri Durdur
          </button>
          <button
            onClick={handleCreateMacro}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Makro
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">
        {/* Macro List */}
        <div className="col-span-12 lg:col-span-4 hw-panel rounded-xl p-4 flex flex-col gap-2">
          <span className="hw-label px-1 mb-1">KAYITLI MAKROLAR ({macros.length})</span>
          <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
            {macros.map((m) => {
              const active = selected?.id === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => {
                    setRecording(false);
                    setSelectedId(m.id);
                  }}
                  className={`p-3 rounded-lg border cursor-pointer transition flex items-center justify-between ${
                    active
                      ? 'bg-[#212127] border-white/25'
                      : 'bg-[#0b0b0d] border-white/[0.05] hover:border-white/15'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-zinc-100 truncate">{m.name}</div>
                    <div className="text-[11px] text-zinc-500 font-mono tnum mt-0.5">
                      {m.steps.length} adım · {m.toggleLoop ? 'Döngü (Aç/Kapa)' : `${m.repeatCount}x`}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteMacro(m.id);
                    }}
                    className="p-1.5 rounded text-zinc-600 hover:text-[#FF4D2E] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Macro Timeline Editor */}
        <div className="col-span-12 lg:col-span-8 hw-panel rounded-xl p-5 flex flex-col gap-4">
          {!selected ? (
            <div className="text-center py-20 text-zinc-500 text-[13px]">Bir makro seçin veya oluşturun.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
                <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                  <input
                    type="text"
                    value={selected.name}
                    onChange={(e) => updateSelected({ name: e.target.value })}
                    className="flex-1 hw-well rounded-lg px-3 py-1.5 text-[13px] font-medium text-white focus:outline-none focus:border-white/25"
                  />
                  {!selected.toggleLoop && (
                    <div className="flex items-center gap-1.5 hw-well rounded-lg px-2.5 py-1.5">
                      <span className="text-[11px] text-zinc-500">Tekrar</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={selected.repeatCount}
                        onChange={(e) => updateSelected({ repeatCount: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-10 bg-transparent text-[12px] font-mono tnum text-white text-right focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setRecording(!recording)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition cursor-pointer ${
                      recording
                        ? 'bg-[#FF4D2E] text-black border-[#FF4D2E]'
                        : 'bg-[#0b0b0d] hover:bg-[#1e1e24] text-zinc-200 border-white/10'
                    }`}
                  >
                    {recording ? <Square className="w-3 h-3 fill-current" /> : <Circle className="w-3 h-3 fill-[#FF4D2E] text-[#FF4D2E]" />}
                    {recording ? 'Kaydı Durdur' : 'Kaydet'}
                  </button>
                  <button
                    onClick={() => onTestMacro(selected.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-white text-[12px] font-medium cursor-pointer transition"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Test Et
                  </button>
                </div>
              </div>

              <div className="hw-well rounded-lg px-3.5 py-2.5">
                <HwSwitch
                  checked={Boolean(selected.toggleLoop)}
                  onChange={(v) => updateSelected({ toggleLoop: v })}
                  label="Sürekli Döngü Modu (Toggle Loop)"
                  sublabel="Auto-Clicker ve BunnyHop gibi makrolar için: tetikleyiciye basınca başlar, tekrar basınca durur"
                />
              </div>

              {recording && (
                <div className="bg-[#FF4D2E]/10 border border-[#FF4D2E]/30 rounded-lg px-3.5 py-2 text-[12px] text-zinc-200">
                  Kayıt aktif — klavyede bastığınız tuşlar gerçek zamanlı gecikmeleriyle ekleniyor.
                </div>
              )}

              {/* Step Builder */}
              <div className="grid grid-cols-12 gap-2 hw-well rounded-lg p-3 items-end">
                <div className="col-span-3">
                  <span className="hw-label block mb-1">TÜR</span>
                  <select
                    value={newStepType}
                    onChange={(e) => {
                      const t = Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6;
                      setNewStepType(t);
                      if (t === 4) setNewStepVk(1);
                      else if (t !== 5 && t !== 6 && newStepVk <= 5) setNewStepVk(0x20);
                    }}
                    className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-zinc-100"
                  >
                    <option value={3}>Tuş Tıkla</option>
                    <option value={1}>Tuşa Bas</option>
                    <option value={2}>Tuşu Bırak</option>
                    <option value={4}>Fare Tıkla</option>
                    <option value={6}>Metin Yaz</option>
                    <option value={5}>Bekle (ms)</option>
                  </select>
                </div>

                <div className="col-span-4">
                  <span className="hw-label block mb-1">{newStepType === 6 ? 'METİN' : 'TUŞ'}</span>
                  {newStepType === 6 ? (
                    <input
                      type="text"
                      value={newStepText}
                      onChange={(e) => setNewStepText(e.target.value)}
                      placeholder="GG WP!"
                      className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] text-zinc-100"
                    />
                  ) : (
                    <select
                      disabled={newStepType === 5}
                      value={newStepVk}
                      onChange={(e) => setNewStepVk(Number(e.target.value))}
                      className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-zinc-100 disabled:opacity-35"
                    >
                      {(newStepType === 4
                        ? KEY_OPTIONS.filter((k) => k.category === 'mouse')
                        : KEY_OPTIONS.filter((k) => k.category !== 'mouse')
                      ).map((k) => (
                        <option key={k.vk} value={k.vk}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="col-span-3">
                  <span className="hw-label block mb-1">GECİKME (MS)</span>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={newStepDelay}
                    onChange={(e) => setNewStepDelay(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] font-mono tnum text-zinc-100"
                  />
                </div>
                <div className="col-span-2">
                  <button
                    onClick={handleAddStep}
                    className="w-full py-1.5 rounded-md bg-white hover:bg-zinc-200 text-black text-[12px] font-semibold cursor-pointer transition"
                  >
                    Ekle
                  </button>
                </div>
              </div>

              {/* Steps List */}
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                {selected.steps.length === 0 ? (
                  <div className="text-center py-12 text-[12px] text-zinc-600 border border-dashed border-white/[0.07] rounded-lg">
                    Henüz adım eklenmedi
                  </div>
                ) : (
                  selected.steps.map((step, idx) => (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#0b0b0d] border border-white/[0.05]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-mono tnum text-zinc-600 w-6">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[12px] font-medium text-zinc-200">{step.label}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="flex items-center gap-1 text-[11px] font-mono tnum text-zinc-500">
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={step.delayMs}
                            onChange={(e) => {
                              const d = Math.max(0, Number(e.target.value) || 0);
                              updateSelected({
                                steps: selected.steps.map((s) => (s.id === step.id ? { ...s, delayMs: d } : s)),
                              });
                            }}
                            className="w-14 bg-[#16161a] border border-white/[0.07] rounded px-1.5 py-0.5 text-right text-zinc-200"
                          />
                          <span>ms</span>
                        </div>
                        <button
                          onClick={() => updateSelected({ steps: selected.steps.filter((s) => s.id !== step.id) })}
                          className="p-1 rounded text-zinc-600 hover:text-[#FF4D2E] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
