import React, { useEffect, useState } from 'react';
import { RotateCcw, Square } from 'lucide-react';
import { ControllerState, TuningSettings } from '../types';
import { ControllerSvg } from './ControllerSvg';
import { CircularityRadar } from './CircularityRadar';
import { HwSlider, SegmentedControl } from './ui';

interface Props {
  state: ControllerState | null;
  tuning: TuningSettings;
  sendCommand: (cmd: string) => void;
}

export const LiveTesterTab: React.FC<Props> = ({ state, tuning, sendCommand }) => {
  const [viewMode, setViewMode] = useState<'raw' | 'proc'>('raw');
  const [leftMotor, setLeftMotor] = useState(0);
  const [rightMotor, setRightMotor] = useState(0);
  const [hzHistory, setHzHistory] = useState<number[]>(() => Array(56).fill(0));

  useEffect(() => {
    const hz = state?.polling.hz ?? 0;
    setHzHistory((prev) => [...prev.slice(1), hz]);
  }, [state?.packet, state?.polling.hz]);

  const applyManualRumble = (lPct: number, rPct: number, durationMs = 0) => {
    setLeftMotor(lPct);
    setRightMotor(rPct);
    const lVal = Math.round((lPct / 100) * 65535);
    const rVal = Math.round((rPct / 100) * 65535);
    sendCommand(`RUMBLE ${lVal} ${rVal} ${durationMs}`);
  };

  const stopRumble = () => {
    setLeftMotor(0);
    setRightMotor(0);
    sendCommand('PATTERN stop');
  };

  const liveLeftPct = Math.round(((state?.rumble.left ?? 0) / 65535) * 100);
  const liveRightPct = Math.round(((state?.rumble.right ?? 0) / 65535) * 100);
  const isMotorActive = liveLeftPct > 0 || liveRightPct > 0;

  const hz = state?.polling.hz ?? 0;
  const peakHz = state?.polling.peakHz ?? 0;
  const avgMs = state?.polling.avgMs ?? 0;
  const minMs = state?.polling.minMs ?? 0;

  const maxChartHz = Math.max(250, peakHz, 1000);
  const sparkPath = hzHistory
    .map((v, i) => {
      const x = (i / (hzHistory.length - 1)) * 320;
      const y = 54 - (Math.min(v, maxChartHz) / maxChartHz) * 48;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-12 gap-5 pb-6">
      {/* Left 7 cols: Hero Hardware Showcase + Precision Telemetry */}
      <div className="col-span-12 xl:col-span-7 flex flex-col gap-5">
        <div className="hw-panel rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="hw-label block">CANLI DONANIM GÖRÜNÜMÜ</span>
              <h2 className="text-[15px] font-semibold text-zinc-100 tracking-tight mt-0.5">
                Fantech Shooter III
              </h2>
            </div>
            <SegmentedControl
              compact
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'raw', label: 'Ham Sensör' },
                { value: 'proc', label: 'Eğri Çıkışı' },
              ]}
            />
          </div>

          <ControllerSvg state={state} showProcessed={viewMode === 'proc'} />
        </div>

        {/* Polling Rate Oscilloscope */}
        <div className="hw-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <span className="hw-label">POLLING RATE & GECİKME TELEMETRİSİ</span>
            <button
              onClick={() => {
                sendCommand('RESET_PEAK');
                setHzHistory(Array(56).fill(0));
              }}
              className="flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-white px-2 py-1 rounded-md hover:bg-white/[0.06] transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Sıfırla
            </button>
          </div>

          <div className="grid grid-cols-4 gap-3 mb-4">
            <div className="hw-well rounded-lg px-3 py-2.5">
              <span className="hw-label block">ANLIK</span>
              <div className="text-xl font-mono font-semibold tnum text-white mt-0.5">
                {Math.round(hz)}
                <span className="text-[11px] text-zinc-500 ml-1 font-normal">Hz</span>
              </div>
            </div>
            <div className="hw-well rounded-lg px-3 py-2.5">
              <span className="hw-label block">ZİRVE</span>
              <div className="text-xl font-mono font-semibold tnum text-[#FF4D2E] mt-0.5">
                {Math.round(peakHz)}
                <span className="text-[11px] text-zinc-500 ml-1 font-normal">Hz</span>
              </div>
            </div>
            <div className="hw-well rounded-lg px-3 py-2.5">
              <span className="hw-label block">ORTALAMA</span>
              <div className="text-lg font-mono font-medium tnum text-zinc-200 mt-1">
                {avgMs > 0 ? `${avgMs.toFixed(2)} ms` : '—'}
              </div>
            </div>
            <div className="hw-well rounded-lg px-3 py-2.5">
              <span className="hw-label block">EN İYİ</span>
              <div className="text-lg font-mono font-medium tnum text-zinc-200 mt-1">
                {minMs > 0 ? `${minMs.toFixed(2)} ms` : '—'}
              </div>
            </div>
          </div>

          <div className="hw-well rounded-lg px-3 py-2.5">
            <svg viewBox="0 0 320 60" className="w-full h-14">
              <line x1="0" y1="8" x2="320" y2="8" stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />
              <line x1="0" y1="30" x2="320" y2="30" stroke="rgba(255,255,255,0.05)" strokeDasharray="2 4" />
              <path d={sparkPath} fill="none" stroke="#FF4D2E" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            <div className="flex items-center justify-between text-[10px] text-zinc-600 mt-1">
              <span>Gerçek hız ölçümü için stickleri hareket ettirin</span>
              <span className="font-mono tnum">MAX 1000 HZ</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right 5 cols: Dual Polar Scopes + Tactile Rumble Console */}
      <div className="col-span-12 xl:col-span-5 flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-4">
          <CircularityRadar
            title="SOL STICK"
            rawX={state?.raw.lx ?? 0}
            rawY={state?.raw.ly ?? 0}
            procX={state?.proc.lx ?? 0}
            procY={state?.proc.ly ?? 0}
            deadzone={tuning.lInner}
          />
          <CircularityRadar
            title="SAĞ STICK"
            rawX={state?.raw.rx ?? 0}
            rawY={state?.raw.ry ?? 0}
            procX={state?.proc.rx ?? 0}
            procY={state?.proc.ry ?? 0}
            deadzone={tuning.rInner}
          />
        </div>

        {/* Haptics & Rumble Console */}
        <div className="hw-panel rounded-xl p-5 flex flex-col gap-4 flex-1">
          <div className="flex items-center justify-between">
            <div>
              <span className="hw-label block">ASİMETRİK HAPTİK KONTROL</span>
              <div className="flex items-center gap-2 mt-0.5">
                <h3 className="text-[14px] font-semibold text-zinc-100">Titreşim Motorları</h3>
                {isMotorActive && (
                  <span className="text-[10px] font-mono tnum px-1.5 py-0.5 rounded bg-[#FF4D2E]/15 text-[#FF4D2E]">
                    AKTİF · {liveLeftPct}% / {liveRightPct}%
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={stopRumble}
              className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                isMotorActive
                  ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black'
                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
              }`}
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              Durdur
            </button>
          </div>

          {/* 4-Level Continuous Output Presets */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: '0%', pct: 0 },
              { label: '30%', pct: 30 },
              { label: '70%', pct: 70 },
              { label: '100%', pct: 100 },
            ].map((lvl) => {
              const selected = leftMotor === lvl.pct && rightMotor === lvl.pct;
              return (
                <button
                  key={lvl.pct}
                  onClick={() => applyManualRumble(lvl.pct, lvl.pct, 0)}
                  className={`py-2 rounded-lg text-[12px] font-mono tnum font-medium border transition cursor-pointer ${
                    selected
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#0b0b0d] border-white/[0.06] text-zinc-400 hover:text-zinc-200 hover:border-white/15'
                  }`}
                >
                  {lvl.label}
                </button>
              );
            })}
          </div>

          {/* Precision Dual Motor Sliders */}
          <div className="space-y-3.5 pt-1">
            <HwSlider
              label="Sol Motor (Ağır / Düşük Frekans)"
              valueText={`${leftMotor}%`}
              min={0}
              max={100}
              value={leftMotor}
              onChange={(v) => applyManualRumble(v, rightMotor, 0)}
            />
            <HwSlider
              label="Sağ Motor (İnce / Yüksek Frekans)"
              valueText={`${rightMotor}%`}
              min={0}
              max={100}
              value={rightMotor}
              color="#E4E4E7"
              onChange={(v) => applyManualRumble(leftMotor, v, 0)}
            />
          </div>

          {/* Pattern Triggers */}
          <div className="pt-3 border-t border-white/[0.06]">
            <span className="hw-label block mb-2.5">HAPTİK TEST DESENLERİ</span>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'pulse', label: 'Darbe' },
                { id: 'heartbeat', label: 'Kalp' },
                { id: 'wave', label: 'Dalga' },
                { id: 'rev', label: 'Motor' },
              ].map((pat) => (
                <button
                  key={pat.id}
                  onClick={() => sendCommand(`PATTERN ${pat.id}`)}
                  className="py-2 rounded-lg text-[12px] font-medium bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.06] hover:border-white/15 text-zinc-300 transition cursor-pointer"
                >
                  {pat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="text-[11px] text-zinc-500 pt-1 leading-relaxed">
            Kol titremiyorsa donanımsal seviyeyi açmak için kolda{' '}
            <span className="font-mono text-zinc-300">TURBO + Sağ Stick ↑</span> yapın.
          </div>
        </div>
      </div>
    </div>
  );
};
