import React from 'react';
import { ControllerState } from '../types';
import { SegmentedControl } from './ui';

interface Props {
  state: ControllerState | null;
  selectedSlot: number;
  onSelectSlot: (slot: number) => void;
}

const ONBOARD_SHORTCUTS = [
  {
    combo: 'TURBO + Sağ Stick ↑ / ↓',
    title: 'Shooter III Titreşim Seviyesi',
    desc: 'Kol üzerindeki 4 seviyeli titreşim gücünü ayarlar (%0 · %30 · %70 · %100).',
  },
  {
    combo: 'BACK + START (0.5 sn)',
    title: 'Studio PC Kontrol Modu',
    desc: 'Fare ve medya kontrolünü her yerden titreşimli onay ile açıp kapatır.',
  },
  {
    combo: 'FN + 1 ... =',
    title: 'Redragon K617 F1–F12',
    desc: '60% klavyede F1–F12 tuşlarına ve F6–F9 makro tetikleyicilerine erişir.',
  },
  {
    combo: 'FN + Win / FN + Space',
    title: 'K617 Oyun Modu & Sıfırlama',
    desc: 'FN+Win Windows tuşunu kilitler; FN+Space (3 sn) klavyeyi sıfırlar.',
  },
];

export const HardwareTab: React.FC<Props> = ({ state, selectedSlot, onSelectSlot }) => {
  const hw = state?.hw;
  const kbd = state?.kbd;
  const mouse = state?.mouse;

  return (
    <div className="space-y-5 pb-6">
      <div>
        <span className="hw-label block">BAĞLI CİHAZLAR & PROTOKOLLER</span>
        <h2 className="text-lg font-semibold tracking-tight text-white mt-0.5">Donanım & Kılavuz</h2>
      </div>

      <div className="grid grid-cols-12 gap-5">
        {/* Fantech Shooter III */}
        <div className="col-span-12 lg:col-span-4 hw-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="hw-label">FANTECH SHOOTER III</span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
              <span className={`w-1.5 h-1.5 rounded-full ${hw?.found ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
              {hw?.found ? 'Bağlı' : 'Bekleniyor'}
            </span>
          </div>

          <div className="divide-y divide-white/[0.06] text-[12px]">
            {[
              { k: 'VID / PID', v: hw?.found ? `0x${hw.vid} / 0x${hw.pid}` : '—', mono: true },
              { k: 'Firmware', v: hw?.found ? hw.fw : '—', mono: true },
              { k: 'Seri No', v: hw?.serial || '—', mono: true },
              { k: 'Protokol', v: 'XInput 1.4 · 1000 Hz' },
            ].map((row) => (
              <div key={row.k} className="flex items-center justify-between py-2">
                <span className="text-zinc-500">{row.k}</span>
                <span className={`${row.mono ? 'font-mono tnum' : ''} text-zinc-200`}>{row.v}</span>
              </div>
            ))}
          </div>

          <div className="pt-1">
            <span className="hw-label block mb-2">XINPUT SLOT</span>
            <SegmentedControl
              compact
              value={selectedSlot}
              onChange={onSelectSlot}
              options={[
                { value: -1, label: 'Oto' },
                { value: 0, label: '1' },
                { value: 1, label: '2' },
                { value: 2, label: '3' },
                { value: 3, label: '4' },
              ]}
            />
          </div>
        </div>

        {/* Redragon K617 Fizz */}
        <div className="col-span-12 lg:col-span-4 hw-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="hw-label">REDRAGON K617 FIZZ</span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
              <span className={`w-1.5 h-1.5 rounded-full ${kbd?.found ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
              {kbd?.found ? 'Bağlı' : 'Bekleniyor'}
            </span>
          </div>

          <div className="divide-y divide-white/[0.06] text-[12px]">
            {[
              { k: 'VID / PID', v: kbd?.found ? `0x${kbd.vid} / 0x${kbd.pid}` : '—', mono: true },
              { k: 'Firmware', v: kbd?.found ? kbd.fw : '—', mono: true },
              { k: 'HID RGB', v: kbd?.rgbReady ? 'Col08 (382B) · Col05/06' : '—', mono: true },
              { k: 'Efektler', v: '27 Canlı · 8 FW · 10 Profil' },
            ].map((row) => (
              <div key={row.k} className="flex items-center justify-between py-2">
                <span className="text-zinc-500">{row.k}</span>
                <span className={`${row.mono ? 'font-mono tnum' : ''} text-zinc-200`}>{row.v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Razer Viper V3 HyperSpeed */}
        <div className="col-span-12 lg:col-span-4 hw-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="hw-label">RAZER VIPER V3</span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
              <span className={`w-1.5 h-1.5 rounded-full ${mouse?.found ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
              {mouse?.found ? 'Bağlı' : 'Raw Input'}
            </span>
          </div>

          <div className="divide-y divide-white/[0.06] text-[12px]">
            {[
              { k: 'VID / PID', v: mouse?.found ? `0x${mouse.vid} / 0x${mouse.pid}` : '—', mono: true },
              { k: 'Firmware', v: mouse?.found ? mouse.fw : '—', mono: true },
              { k: 'Zirve Polling', v: mouse?.peakHz ? `${Math.round(mouse.peakHz)} Hz` : '—', mono: true },
              { k: 'Motor', v: 'Win32 Raw Input · 8000 Hz' },
            ].map((row) => (
              <div key={row.k} className="flex items-center justify-between py-2">
                <span className="text-zinc-500">{row.k}</span>
                <span className={`${row.mono ? 'font-mono tnum' : ''} text-zinc-200`}>{row.v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Shortcuts */}
      <div className="hw-panel rounded-xl p-5">
        <span className="hw-label block mb-3">DAHİLİ DONANIM KISAYOLLARI</span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ONBOARD_SHORTCUTS.map((sc) => (
            <div key={sc.title} className="hw-well rounded-lg p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[12px] font-semibold text-zinc-100">{sc.title}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                  {sc.combo}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">{sc.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
