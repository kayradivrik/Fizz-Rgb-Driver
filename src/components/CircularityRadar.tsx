import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';

interface Props {
  title: string;
  rawX: number;
  rawY: number;
  procX: number;
  procY: number;
  deadzone: number;
}

const SECTORS = 72;

export const CircularityRadar: React.FC<Props> = ({
  title,
  rawX,
  rawY,
  procX,
  procY,
  deadzone,
}) => {
  const maxBySector = useRef<Float32Array>(new Float32Array(SECTORS));
  const [avgError, setAvgError] = useState<number | null>(null);
  const [coverage, setCoverage] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const mag = Math.hypot(rawX, rawY);
    if (mag >= 0.72) {
      let angle = Math.atan2(rawY, rawX);
      if (angle < 0) angle += Math.PI * 2;
      const sector = Math.min(SECTORS - 1, Math.floor((angle / (Math.PI * 2)) * SECTORS));
      if (mag > maxBySector.current[sector]) {
        maxBySector.current[sector] = mag;
        let sumErr = 0;
        let count = 0;
        for (let i = 0; i < SECTORS; i++) {
          const v = maxBySector.current[i];
          if (v > 0.72) {
            sumErr += Math.abs(v - 1.0);
            count++;
          }
        }
        setCoverage(Math.round((count / SECTORS) * 100));
        setAvgError(count > 0 ? (sumErr / count) * 100 : null);
        setTick((t) => t + 1);
      }
    }
  }, [rawX, rawY]);

  const handleReset = () => {
    maxBySector.current.fill(0);
    setAvgError(null);
    setCoverage(0);
    setTick((t) => t + 1);
  };

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const R = 70;

  const pts: string[] = [];
  for (let i = 0; i < SECTORS; i++) {
    const v = maxBySector.current[i];
    if (v > 0.05) {
      const ang = ((i + 0.5) / SECTORS) * Math.PI * 2;
      const px = cx + Math.cos(ang) * Math.min(1.2, v) * R;
      const py = cy - Math.sin(ang) * Math.min(1.2, v) * R;
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
  }

  const rawPx = cx + rawX * R;
  const rawPy = cy - rawY * R;
  const procPx = cx + procX * R;
  const procPy = cy - procY * R;
  const mag = Math.hypot(rawX, rawY);

  return (
    <div className="hw-panel rounded-xl p-4 flex flex-col">
      <div className="flex items-start justify-between mb-3">
        <div>
          <span className="hw-label block">{title}</span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-semibold font-mono tnum text-zinc-100">
              {avgError !== null ? `${avgError.toFixed(2)}%` : '—'}
            </span>
            <span className="text-[10px] text-zinc-500">
              {coverage > 0 ? `hata · ${coverage}%` : 'daire çiz'}
            </span>
          </div>
        </div>
        <button
          onClick={handleReset}
          title="Sıfırla"
          className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-center my-1">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
          {/* Square calibration boundary */}
          <rect
            x={cx - R}
            y={cy - R}
            width={R * 2}
            height={R * 2}
            fill="#0b0b0d"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
            rx="2"
          />

          {/* Radial degree ticks */}
          {[0, 45, 90, 135].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={cx - Math.cos(rad) * R}
                y1={cy - Math.sin(rad) * R}
                x2={cx + Math.cos(rad) * R}
                y2={cy + Math.sin(rad) * R}
                stroke="rgba(255,255,255,0.045)"
                strokeWidth="1"
              />
            );
          })}

          {/* Reference rings */}
          <circle cx={cx} cy={cy} r={R} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx={cx} cy={cy} r={R * 0.5} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

          {/* Deadzone indicator */}
          {deadzone > 0.005 && (
            <circle
              cx={cx}
              cy={cy}
              r={deadzone * R}
              fill="rgba(255,255,255,0.04)"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
          )}

          {/* Recorded Circularity Sweep */}
          {pts.length >= 3 && (
            <polygon
              points={pts.join(' ')}
              fill="rgba(255, 77, 46, 0.14)"
              stroke="#FF4D2E"
              strokeWidth="1.25"
            />
          )}

          {tick >= 0 &&
            Array.from({ length: SECTORS }).map((_, i) => {
              const v = maxBySector.current[i];
              if (v <= 0.72) return null;
              const ang = ((i + 0.5) / SECTORS) * Math.PI * 2;
              const px = cx + Math.cos(ang) * Math.min(1.2, v) * R;
              const py = cy - Math.sin(ang) * Math.min(1.2, v) * R;
              return <circle key={i} cx={px} cy={py} r={1.3} fill="#FF4D2E" opacity="0.9" />;
            })}

          {/* Vector & Live Cursor */}
          <line x1={cx} y1={cy} x2={rawPx} y2={rawPy} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          <circle cx={procPx} cy={procPy} r="5.5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
          <circle cx={rawPx} cy={rawPy} r="3.5" fill="#FF4D2E" stroke="#ffffff" strokeWidth="1.2" />
        </svg>
      </div>

      {/* Crisp Tabular Telemetry Footer */}
      <div className="grid grid-cols-3 gap-2 pt-3 mt-2 border-t border-white/[0.06] font-mono tnum text-[11px]">
        <div>
          <span className="text-[9px] text-zinc-600 block">X</span>
          <span className="text-zinc-300">{rawX >= 0 ? `+${rawX.toFixed(2)}` : rawX.toFixed(2)}</span>
        </div>
        <div className="text-center">
          <span className="text-[9px] text-zinc-600 block">Y</span>
          <span className="text-zinc-300">{rawY >= 0 ? `+${rawY.toFixed(2)}` : rawY.toFixed(2)}</span>
        </div>
        <div className="text-right">
          <span className="text-[9px] text-zinc-600 block">GENLİK</span>
          <span className={mag > 0.98 ? 'text-[#FF4D2E] font-semibold' : 'text-zinc-300'}>
            {(mag * 100).toFixed(0)}%
          </span>
        </div>
      </div>
    </div>
  );
};
