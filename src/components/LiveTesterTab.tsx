import React, { useEffect, useState } from 'react';
import { RotateCcw, Square } from 'lucide-react';
import { AudioRumbleSettings, ControllerState, TuningSettings } from '../types';
import { ControllerSvg } from './ControllerSvg';
import { CircularityRadar } from './CircularityRadar';
import { HwSlider, HwSwitch, SegmentedControl } from './ui';

interface Props {
  state: ControllerState | null;
  tuning: TuningSettings;
  audioRumble: AudioRumbleSettings;
  onChangeAudioRumble: (next: AudioRumbleSettings) => void;
  sendCommand: (cmd: string) => void;
}

export const LiveTesterTab: React.FC<Props> = ({
  state,
  tuning,
  audioRumble,
  onChangeAudioRumble,
  sendCommand,
}) => {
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
    <div className="space-y-6 pb-8">
      {/* Clean Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-white">Canlı Monitör</h1>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            Hall-Effect sensör testi, circularity ölçümü ve asimetrik titreşim kontrolü
          </p>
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

      {/* Row 1: Balanced Hero Showcase (7 cols) + Dual Polar Scopes (5 cols) */}
      <div className="grid grid-cols-12 gap-5 items-stretch">
        <div className="col-span-12 xl:col-span-7 hw-panel rounded-2xl p-6 flex flex-col justify-center">
          <ControllerSvg state={state} showProcessed={viewMode === 'proc'} />
        </div>

        <div className="col-span-12 xl:col-span-5 grid grid-cols-2 gap-4">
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
      </div>

      {/* Row 2: Polling Rate (6 cols) + Haptics Console (6 cols) */}
      <div className="grid grid-cols-12 gap-5">
        {/* Polling Rate */}
        <div className="col-span-12 lg:col-span-6 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-zinc-100">Polling Rate & Gecikme</h3>
            <button
              onClick={() => {
                sendCommand('RESET_PEAK');
                setHzHistory(Array(56).fill(0));
              }}
              className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-white px-2 py-1 rounded-md hover:bg-white/[0.05] transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Sıfırla
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            <div className="hw-well rounded-xl px-3 py-2.5">
              <span className="hw-label block">ANLIK</span>
              <div className="text-lg font-mono font-semibold tnum text-white mt-0.5">{Math.round(hz)}</div>
            </div>
            <div className="hw-well rounded-xl px-3 py-2.5">
              <span className="hw-label block">ZİRVE</span>
              <div className="text-lg font-mono font-semibold tnum text-[#FF4D2E] mt-0.5">{Math.round(peakHz)}</div>
            </div>
            <div className="hw-well rounded-xl px-3 py-2.5">
              <span className="hw-label block">ORT.</span>
              <div className="text-[15px] font-mono tnum text-zinc-200 mt-1">
                {avgMs > 0 ? `${avgMs.toFixed(1)}ms` : '—'}
              </div>
            </div>
            <div className="hw-well rounded-xl px-3 py-2.5">
              <span className="hw-label block">EN İYİ</span>
              <div className="text-[15px] font-mono tnum text-zinc-200 mt-1">
                {minMs > 0 ? `${minMs.toFixed(1)}ms` : '—'}
              </div>
            </div>
          </div>

          <div className="hw-well rounded-xl px-3 py-2.5">
            <svg viewBox="0 0 320 60" className="w-full h-14">
              <line x1="0" y1="10" x2="320" y2="10" stroke="rgba(255,255,255,0.045)" strokeDasharray="2 4" />
              <line x1="0" y1="32" x2="320" y2="32" stroke="rgba(255,255,255,0.045)" strokeDasharray="2 4" />
              <path d={sparkPath} fill="none" stroke="#FF4D2E" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        {/* Haptic Rumble Console */}
        <div className="col-span-12 lg:col-span-6 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <h3 className="text-[13px] font-semibold text-zinc-100">Asimetrik Titreşim</h3>
              {isMotorActive && (
                <span className="text-[10px] font-mono tnum px-2 py-0.5 rounded-full bg-[#FF4D2E]/15 text-[#FF4D2E]">
                  {liveLeftPct}% · {liveRightPct}%
                </span>
              )}
            </div>
            <button
              onClick={stopRumble}
              className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                isMotorActive
                  ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black'
                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
              }`}
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              Durdur
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <HwSlider
              label="Sol Motor (Ağır)"
              valueText={`${leftMotor}%`}
              min={0}
              max={100}
              value={leftMotor}
              onChange={(v) => applyManualRumble(v, rightMotor, 0)}
            />
            <HwSlider
              label="Sağ Motor (İnce)"
              valueText={`${rightMotor}%`}
              min={0}
              max={100}
              value={rightMotor}
              color="#E4E4E7"
              onChange={(v) => applyManualRumble(leftMotor, v, 0)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.05]">
            <div className="flex items-center gap-1.5">
              {[0, 30, 70, 100].map((pct) => (
                <button
                  key={pct}
                  onClick={() => applyManualRumble(pct, pct, 0)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono tnum border transition cursor-pointer ${
                    leftMotor === pct && rightMotor === pct
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#0a0a0c] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { id: 'pulse', label: 'Darbe' },
                { id: 'heartbeat', label: 'Kalp' },
                { id: 'wave', label: 'Dalga' },
                { id: 'rev', label: 'Motor' },
              ].map((pat) => (
                <button
                  key={pat.id}
                  onClick={() => sendCommand(`PATTERN ${pat.id}`)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#0a0a0c] hover:bg-[#1c1c21] border border-white/[0.06] text-zinc-300 transition cursor-pointer"
                >
                  {pat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bas-Haptik (Audio-to-Rumble) */}
          <div className="pt-3 border-t border-white/[0.05] space-y-3">
            <HwSwitch
              checked={audioRumble.enabled}
              onChange={(enabled) => onChangeAudioRumble({ ...audioRumble, enabled })}
              label="Bas-Haptik (Audio-to-Rumble)"
              sublabel="WASAPI sistem sesindeki bas vuruşlarını ağır motora aktarır"
            />
            {audioRumble.enabled && (
              <div className="grid grid-cols-2 gap-3 hw-well rounded-xl p-3">
                <HwSlider
                  label="Bas Eşiği"
                  valueText={`${audioRumble.threshold}%`}
                  min={5}
                  max={85}
                  value={audioRumble.threshold}
                  onChange={(threshold) => onChangeAudioRumble({ ...audioRumble, threshold })}
                />
                <HwSlider
                  label="Haptik Şiddeti"
                  valueText={`${audioRumble.strength}%`}
                  min={15}
                  max={100}
                  value={audioRumble.strength}
                  color="#E4E4E7"
                  onChange={(strength) => onChangeAudioRumble({ ...audioRumble, strength })}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
