import React from 'react';
import { RotateCcw, ArrowLeftRight } from 'lucide-react';
import { ControllerState, CurveType, TuningSettings } from '../types';
import { CURVE_NAMES, DEFAULT_TUNING, evaluateCurve } from '../constants';
import { HwSlider, HwSwitch } from './ui';

interface Props {
  state: ControllerState | null;
  tuning: TuningSettings;
  onChange: (next: TuningSettings) => void;
}

const CurvePlot: React.FC<{
  inner: number;
  outer: number;
  curve: CurveType;
  gamma: number;
  liveInput: number;
  accent: string;
}> = ({ inner, outer, curve, gamma, liveInput, accent }) => {
  const W = 240;
  const H = 138;
  const pad = 16;
  const innerW = W - pad * 2;
  const innerH = H - pad * 2;

  const mapX = (x: number) => pad + x * innerW;
  const mapY = (y: number) => H - pad - y * innerH;

  const evalOutput = (inp: number) => {
    if (inp <= inner) return 0;
    const effOuter = Math.max(inner + 0.05, outer);
    const norm = Math.min(1, Math.max(0, (inp - inner) / (effOuter - inner)));
    return evaluateCurve(norm, curve, gamma);
  };

  const pts: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const x = i / 50;
    const y = evalOutput(x);
    pts.push(`${i === 0 ? 'M' : 'L'} ${mapX(x).toFixed(1)} ${mapY(y).toFixed(1)}`);
  }

  const liveClamped = Math.min(1, Math.max(0, liveInput));
  const liveOut = evalOutput(liveClamped);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-36 hw-well rounded-lg">
      {[0.25, 0.5, 0.75].map((g) => (
        <React.Fragment key={g}>
          <line x1={mapX(g)} y1={pad} x2={mapX(g)} y2={H - pad} stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
          <line x1={pad} y1={mapY(g)} x2={W - pad} y2={mapY(g)} stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
        </React.Fragment>
      ))}
      <rect x={pad} y={pad} width={inner * innerW} height={innerH} fill="rgba(255, 77, 46, 0.08)" />
      <line x1={mapX(0)} y1={mapY(0)} x2={mapX(1)} y2={mapY(1)} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 4" strokeWidth="1" />
      <path d={pts.join(' ')} fill="none" stroke={accent} strokeWidth="2" />
      <line x1={mapX(liveClamped)} y1={H - pad} x2={mapX(liveClamped)} y2={mapY(liveOut)} stroke={accent} strokeDasharray="2 2" opacity="0.45" />
      <circle cx={mapX(liveClamped)} cy={mapY(liveOut)} r="4" fill={accent} stroke="#ffffff" strokeWidth="1.4" />
    </svg>
  );
};

export const TuningTab: React.FC<Props> = ({ state, tuning, onChange }) => {
  const update = (patch: Partial<TuningSettings>) => onChange({ ...tuning, ...patch });

  const lMag = Math.hypot(state?.raw.lx ?? 0, state?.raw.ly ?? 0);
  const rMag = Math.hypot(state?.raw.rx ?? 0, state?.raw.ry ?? 0);

  return (
    <div className="space-y-5 pb-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <span className="hw-label block">KALİBRASYON & TEPKİ</span>
          <h2 className="text-lg font-semibold tracking-tight text-white mt-0.5">Stick & Tetik Ayarları</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => update({ swapSticks: !tuning.swapSticks })}
            className={`flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-lg border transition cursor-pointer ${
              tuning.swapSticks
                ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black'
                : 'bg-[#141417] border-white/[0.08] text-zinc-300 hover:border-white/20'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Stickleri Değiştir
          </button>
          <button
            onClick={() => onChange({ ...DEFAULT_TUNING })}
            className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-lg bg-[#141417] border border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Sıfırla
          </button>
        </div>
      </div>

      {/* Dual Stick Tuning Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Stick */}
        <div className="hw-panel rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="hw-label block">SOL ANALOG</span>
              <h3 className="text-[14px] font-semibold text-white mt-0.5">Sol Hall-Effect Stick</h3>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-24">
                <HwSwitch checked={tuning.lInvX} onChange={(v) => update({ lInvX: v })} label="X Ters" />
              </div>
              <div className="w-24">
                <HwSwitch checked={tuning.lInvY} onChange={(v) => update({ lInvY: v })} label="Y Ters" />
              </div>
            </div>
          </div>

          <CurvePlot
            inner={tuning.lInner}
            outer={tuning.lOuter}
            curve={tuning.lCurve}
            gamma={tuning.lGamma}
            liveInput={lMag}
            accent="#FF4D2E"
          />

          <div className="grid grid-cols-2 gap-5">
            <HwSlider
              label="İç Ölü Bölge"
              valueText={`${Math.round(tuning.lInner * 100)}%`}
              min={0}
              max={35}
              value={Math.round(tuning.lInner * 100)}
              onChange={(v) => update({ lInner: v / 100 })}
            />
            <HwSlider
              label="Dış Eşik"
              valueText={`${Math.round(tuning.lOuter * 100)}%`}
              min={55}
              max={100}
              value={Math.round(tuning.lOuter * 100)}
              color="#E4E4E7"
              onChange={(v) => update({ lOuter: v / 100 })}
            />
          </div>

          <div>
            <span className="hw-label block mb-2">TEPKİ EĞRİSİ</span>
            <div className="grid grid-cols-5 gap-1.5">
              {([0, 1, 2, 3, 4] as CurveType[]).map((c) => (
                <button
                  key={c}
                  onClick={() => update({ lCurve: c })}
                  className={`py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                    tuning.lCurve === c
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#0b0b0d] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {CURVE_NAMES[c].name.split(' ')[0]}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-500 mt-2">{CURVE_NAMES[tuning.lCurve].desc}</p>
          </div>

          {tuning.lCurve === 4 && (
            <HwSlider
              label="Özel Gamma Üssü"
              valueText={tuning.lGamma.toFixed(2)}
              min={30}
              max={350}
              value={Math.round(tuning.lGamma * 100)}
              onChange={(v) => update({ lGamma: v / 100 })}
            />
          )}
        </div>

        {/* Right Stick */}
        <div className="hw-panel rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="hw-label block">SAĞ ANALOG</span>
              <h3 className="text-[14px] font-semibold text-white mt-0.5">Sağ Hall-Effect Stick</h3>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-24">
                <HwSwitch checked={tuning.rInvX} onChange={(v) => update({ rInvX: v })} label="X Ters" />
              </div>
              <div className="w-24">
                <HwSwitch checked={tuning.rInvY} onChange={(v) => update({ rInvY: v })} label="Y Ters" />
              </div>
            </div>
          </div>

          <CurvePlot
            inner={tuning.rInner}
            outer={tuning.rOuter}
            curve={tuning.rCurve}
            gamma={tuning.rGamma}
            liveInput={rMag}
            accent="#FF4D2E"
          />

          <div className="grid grid-cols-2 gap-5">
            <HwSlider
              label="İç Ölü Bölge"
              valueText={`${Math.round(tuning.rInner * 100)}%`}
              min={0}
              max={35}
              value={Math.round(tuning.rInner * 100)}
              onChange={(v) => update({ rInner: v / 100 })}
            />
            <HwSlider
              label="Dış Eşik"
              valueText={`${Math.round(tuning.rOuter * 100)}%`}
              min={55}
              max={100}
              value={Math.round(tuning.rOuter * 100)}
              color="#E4E4E7"
              onChange={(v) => update({ rOuter: v / 100 })}
            />
          </div>

          <div>
            <span className="hw-label block mb-2">TEPKİ EĞRİSİ</span>
            <div className="grid grid-cols-5 gap-1.5">
              {([0, 1, 2, 3, 4] as CurveType[]).map((c) => (
                <button
                  key={c}
                  onClick={() => update({ rCurve: c })}
                  className={`py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                    tuning.rCurve === c
                      ? 'bg-[#232329] border-white/25 text-white'
                      : 'bg-[#0b0b0d] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {CURVE_NAMES[c].name.split(' ')[0]}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-500 mt-2">{CURVE_NAMES[tuning.rCurve].desc}</p>
          </div>

          {tuning.rCurve === 4 && (
            <HwSlider
              label="Özel Gamma Üssü"
              valueText={tuning.rGamma.toFixed(2)}
              min={30}
              max={350}
              value={Math.round(tuning.rGamma * 100)}
              onChange={(v) => update({ rGamma: v / 100 })}
            />
          )}
        </div>
      </div>

      {/* Triggers & Profile Haptic Scale */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* LT */}
        <div className="hw-panel rounded-xl p-5 space-y-4">
          <div className="flex items-baseline justify-between">
            <span className="hw-label">SOL TETİK (LT)</span>
            <span className="text-[12px] font-mono tnum text-zinc-200">
              {Math.round((state?.proc.lt ?? 0) * 100)}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-[#FF4D2E]" style={{ width: `${(state?.proc.lt ?? 0) * 100}%` }} />
          </div>
          <HwSlider
            label="Başlangıç Ölü Bölge"
            valueText={`${Math.round(tuning.ltDead * 100)}%`}
            min={0}
            max={40}
            value={Math.round(tuning.ltDead * 100)}
            color="#E4E4E7"
            onChange={(v) => update({ ltDead: v / 100 })}
          />
          <HwSlider
            label="Saç Tetik Eşiği"
            valueText={`${Math.round(tuning.ltHair * 100)}%`}
            min={20}
            max={100}
            value={Math.round(tuning.ltHair * 100)}
            onChange={(v) => update({ ltHair: v / 100 })}
          />
        </div>

        {/* RT */}
        <div className="hw-panel rounded-xl p-5 space-y-4">
          <div className="flex items-baseline justify-between">
            <span className="hw-label">SAĞ TETİK (RT)</span>
            <span className="text-[12px] font-mono tnum text-zinc-200">
              {Math.round((state?.proc.rt ?? 0) * 100)}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-[#FF4D2E]" style={{ width: `${(state?.proc.rt ?? 0) * 100}%` }} />
          </div>
          <HwSlider
            label="Başlangıç Ölü Bölge"
            valueText={`${Math.round(tuning.rtDead * 100)}%`}
            min={0}
            max={40}
            value={Math.round(tuning.rtDead * 100)}
            color="#E4E4E7"
            onChange={(v) => update({ rtDead: v / 100 })}
          />
          <HwSlider
            label="Saç Tetik Eşiği"
            valueText={`${Math.round(tuning.rtHair * 100)}%`}
            min={20}
            max={100}
            value={Math.round(tuning.rtHair * 100)}
            onChange={(v) => update({ rtHair: v / 100 })}
          />
        </div>

        {/* Haptic Pattern Scale */}
        <div className="hw-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-baseline justify-between">
            <span className="hw-label">HAPTİK EFEKT ŞİDDETİ</span>
            <span className="text-[14px] font-mono tnum font-semibold text-white">
              {Math.round(tuning.rumbleScale * 100)}%
            </span>
          </div>
          <div className="my-3">
            <HwSlider
              min={0}
              max={100}
              value={Math.round(tuning.rumbleScale * 100)}
              onChange={(v) => update({ rumbleScale: v / 100 })}
            />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[0, 0.3, 0.7, 1.0].map((v) => (
              <button
                key={v}
                onClick={() => update({ rumbleScale: v })}
                className={`py-1.5 rounded-lg text-[11px] font-mono tnum border cursor-pointer transition ${
                  Math.abs(tuning.rumbleScale - v) < 0.05
                    ? 'bg-[#232329] border-white/25 text-white'
                    : 'bg-[#0b0b0d] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {Math.round(v * 100)}%
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
