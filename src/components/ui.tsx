import React from 'react';

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
  color?: string;
  label?: string;
  valueText?: string;
}

export const HwSlider: React.FC<SliderProps> = ({
  value,
  min,
  max,
  step = 1,
  onChange,
  color = '#FF4D2E',
  label,
  valueText,
}) => {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="w-full">
      {(label || valueText) && (
        <div className="flex items-center justify-between mb-1">
          {label && <span className="text-[12px] text-zinc-400">{label}</span>}
          {valueText && <span className="text-[12px] font-mono tnum text-zinc-100 font-medium">{valueText}</span>}
        </div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="hw-slider"
        style={
          {
            '--slider-pct': `${Math.max(0, Math.min(100, pct))}%`,
            '--slider-color': color,
          } as React.CSSProperties
        }
      />
    </div>
  );
};

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  sublabel?: string;
}

export const HwSwitch: React.FC<SwitchProps> = ({ checked, onChange, label, sublabel }) => {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-3 w-full text-left group cursor-pointer"
    >
      {(label || sublabel) && (
        <div className="min-w-0">
          {label && <div className="text-[13px] font-medium text-zinc-200 group-hover:text-white transition">{label}</div>}
          {sublabel && <div className="text-[11px] text-zinc-500 mt-0.5 leading-snug">{sublabel}</div>}
        </div>
      )}
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 border ${
          checked
            ? 'bg-[#FF4D2E] border-[#FF4D2E]'
            : 'bg-zinc-800/90 border-white/10 group-hover:border-white/20'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
          }`}
        />
      </span>
    </button>
  );
};

interface SegmentOption<T extends string | number> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  compact = false,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (val: T) => void;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0b0b0d] border border-white/[0.06]">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`${compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]'} rounded-md font-medium transition-all cursor-pointer ${
              active
                ? 'bg-[#232329] text-white shadow-[0_1px_2px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
