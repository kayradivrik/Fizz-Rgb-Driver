import React from 'react';
import { ControllerState } from '../types';

interface Props {
  state: ControllerState | null;
  showProcessed?: boolean;
}

export const ControllerSvg: React.FC<Props> = ({ state, showProcessed = false }) => {
  const connected = state?.connected ?? false;
  const btns = state?.buttons ?? 0;
  const axes = showProcessed ? state?.proc : state?.raw;
  const lx = axes?.lx ?? 0;
  const ly = axes?.ly ?? 0;
  const rx = axes?.rx ?? 0;
  const ry = axes?.ry ?? 0;
  const lt = axes?.lt ?? 0;
  const rt = axes?.rt ?? 0;

  const isPressed = (mask: number) => connected && (btns & mask) !== 0;

  const a = isPressed(0x1000);
  const b = isPressed(0x2000);
  const x = isPressed(0x4000);
  const y = isPressed(0x8000);
  const lb = isPressed(0x0100);
  const rb = isPressed(0x0200);
  const dUp = isPressed(0x0001);
  const dDown = isPressed(0x0002);
  const dLeft = isPressed(0x0004);
  const dRight = isPressed(0x0008);
  const start = isPressed(0x0010);
  const back = isPressed(0x0020);
  const l3 = isPressed(0x0040);
  const r3 = isPressed(0x0080);

  const rumbling = (state?.rumble.left ?? 0) > 0 || (state?.rumble.right ?? 0) > 0;
  const desktopMode = state?.desktopMode ?? false;
  const lActive = Math.hypot(lx, ly) > 0.04;
  const rActive = Math.hypot(rx, ry) > 0.04;

  const stickShift = 14; // px travel inside the real thumbstick ring

  return (
    <div className="relative flex flex-col items-center justify-center w-full pt-1">
      {/* Precision Analog Trigger Gauges */}
      <div className="grid grid-cols-3 items-end w-full max-w-[460px] px-6 mb-1 z-10">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span className="hw-label">LT</span>
            <span className={`text-[11px] font-mono tnum ${lt > 0.02 ? 'text-white' : 'text-zinc-500'}`}>
              {Math.round(lt * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${Math.min(100, lt * 100)}%`,
                backgroundColor: lt > 0.02 ? '#FF4D2E' : '#3f3f46',
              }}
            />
          </div>
        </div>

        <div className="text-center">
          <span className="text-[10px] font-mono tracking-[0.2em] uppercase text-zinc-500">
            WGP13S
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span className={`text-[11px] font-mono tnum ${rt > 0.02 ? 'text-white' : 'text-zinc-500'}`}>
              {Math.round(rt * 100)}%
            </span>
            <span className="hw-label">RT</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full ml-auto transition-[width] duration-75"
              style={{
                width: `${Math.min(100, rt * 100)}%`,
                backgroundColor: rt > 0.02 ? '#FF4D2E' : '#3f3f46',
              }}
            />
          </div>
        </div>
      </div>

      {/* Real Official Fantech Shooter III WGP13S Black Photo Stage (1:1 aspect with trimmed vertical margin) */}
      <div className="relative w-full max-w-[480px] aspect-square -my-14 sm:-my-20 flex items-center justify-center overflow-visible">
        {/* Subtle studio halo */}
        <div
          className={`pointer-events-none absolute inset-16 rounded-full blur-2xl transition-opacity duration-200 ${
            rumbling ? 'bg-[#FF4D2E]/20 opacity-100' : 'bg-white/[0.04] opacity-80'
          }`}
        />

        <img
          src="./assets/fantech-shooter3.png"
          alt="Fantech Shooter III WGP13S"
          draggable={false}
          className={`w-full h-full object-contain select-none transition-transform duration-75 ${
            rumbling ? 'scale-[1.008]' : ''
          }`}
          style={{
            filter: rumbling
              ? 'drop-shadow(0 22px 38px rgba(255, 77, 46, 0.25))'
              : 'drop-shadow(0 24px 38px rgba(0, 0, 0, 0.82))',
          }}
        />

        {/* LB & RB Live Bumper Glow Pills */}
        <div
          className={`pointer-events-none absolute left-[30%] top-[27.2%] -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold tracking-wider border transition-all duration-75 ${
            lb
              ? 'bg-[#FF4D2E] border-white text-black shadow-[0_0_16px_#FF4D2E] scale-110'
              : 'bg-black/45 border-white/10 text-zinc-500 opacity-75'
          }`}
        >
          LB
        </div>
        <div
          className={`pointer-events-none absolute left-[70%] top-[27.2%] -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold tracking-wider border transition-all duration-75 ${
            rb
              ? 'bg-[#FF4D2E] border-white text-black shadow-[0_0_16px_#FF4D2E] scale-110'
              : 'bg-black/45 border-white/10 text-zinc-500 opacity-75'
          }`}
        >
          RB
        </div>

        {/* Center Fantech Emblem Live Status Glow */}
        <div
          className={`pointer-events-none absolute left-[50%] top-[35.5%] -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full transition-all duration-150 ${
            desktopMode
              ? 'bg-amber-400/30 ring-2 ring-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.7)]'
              : connected
                ? 'bg-[#FF4D2E]/10 ring-1 ring-[#FF4D2E]/40'
                : 'opacity-0'
          }`}
        />

        {/* Back & Start Live Overlays */}
        <div
          className={`pointer-events-none absolute left-[39%] top-[35.8%] -translate-x-1/2 -translate-y-1/2 w-6 h-3 rounded-full rotate-45 transition-all duration-75 ${
            back ? 'bg-[#FF4D2E] shadow-[0_0_14px_#FF4D2E] scale-110' : 'opacity-0'
          }`}
        />
        <div
          className={`pointer-events-none absolute left-[61%] top-[35.8%] -translate-x-1/2 -translate-y-1/2 w-6 h-3 rounded-full -rotate-45 transition-all duration-75 ${
            start ? 'bg-[#FF4D2E] shadow-[0_0_14px_#FF4D2E] scale-110' : 'opacity-0'
          }`}
        />

        {/* Left Hall-Effect Stick Live Vector Overlay */}
        <div className="pointer-events-none absolute left-[29%] top-[41.2%] -translate-x-1/2 -translate-y-1/2 w-[11.5%] h-[11.5%] flex items-center justify-center">
          <div
            className={`w-full h-full rounded-full border-2 flex items-center justify-center transition-colors duration-75 ${
              l3
                ? 'bg-[#FF4D2E]/45 border-white shadow-[0_0_18px_#FF4D2E]'
                : lActive
                  ? 'border-[#FF4D2E] bg-[#FF4D2E]/15 shadow-[0_0_12px_rgba(255,77,46,0.45)]'
                  : 'border-white/15'
            }`}
            style={{
              transform: `translate(${lx * stickShift}px, ${-ly * stickShift}px)`,
            }}
          >
            {(lActive || l3) && <span className="w-2 h-2 rounded-full bg-white shadow" />}
          </div>
        </div>

        {/* Right Hall-Effect Stick Live Vector Overlay */}
        <div className="pointer-events-none absolute left-[60.6%] top-[54.4%] -translate-x-1/2 -translate-y-1/2 w-[11.5%] h-[11.5%] flex items-center justify-center">
          <div
            className={`w-full h-full rounded-full border-2 flex items-center justify-center transition-colors duration-75 ${
              r3
                ? 'bg-[#FF4D2E]/45 border-white shadow-[0_0_18px_#FF4D2E]'
                : rActive
                  ? 'border-[#FF4D2E] bg-[#FF4D2E]/15 shadow-[0_0_12px_rgba(255,77,46,0.45)]'
                  : 'border-white/15'
            }`}
            style={{
              transform: `translate(${rx * stickShift}px, ${-ry * stickShift}px)`,
            }}
          >
            {(rActive || r3) && <span className="w-2 h-2 rounded-full bg-white shadow" />}
          </div>
        </div>

        {/* D-Pad 4-Way Live Highlights */}
        {[
          { on: dUp, cls: 'left-[38.8%] top-[50.8%]' },
          { on: dDown, cls: 'left-[38.8%] top-[58.8%]' },
          { on: dLeft, cls: 'left-[34.8%] top-[54.8%]' },
          { on: dRight, cls: 'left-[42.8%] top-[54.8%]' },
        ].map((d, i) => (
          <div
            key={i}
            className={`pointer-events-none absolute ${d.cls} -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-sm transition-all duration-75 ${
              d.on ? 'bg-[#FF4D2E] ring-2 ring-white shadow-[0_0_14px_#FF4D2E] scale-110' : 'opacity-0'
            }`}
          />
        ))}

        {/* ABXY Face Buttons Live Highlights */}
        {[
          { key: 'Y', on: y, cls: 'left-[70.6%] top-[35.8%]' },
          { key: 'X', on: x, cls: 'left-[65.4%] top-[41.2%]' },
          { key: 'B', on: b, cls: 'left-[75.8%] top-[41.2%]' },
          { key: 'A', on: a, cls: 'left-[70.6%] top-[46.5%]' },
        ].map((btn) => (
          <div
            key={btn.key}
            className={`pointer-events-none absolute ${btn.cls} -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono font-bold transition-all duration-75 ${
              btn.on
                ? 'bg-[#FF4D2E] text-black ring-2 ring-white shadow-[0_0_16px_#FF4D2E] scale-110'
                : 'opacity-0'
            }`}
          >
            {btn.key}
          </div>
        ))}
      </div>
    </div>
  );
};
