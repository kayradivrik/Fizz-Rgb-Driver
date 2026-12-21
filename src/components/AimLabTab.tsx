import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { ControllerState } from '../types';
import { SegmentedControl } from './ui';

interface Props {
  state: ControllerState | null;
}

interface TargetDot {
  id: number;
  x: number; // % 12..88
  y: number; // % 15..85
}

export const AimLabTab: React.FC<Props> = ({ state }) => {
  const [mode, setMode] = useState<'reflex' | 'gridshot' | 'tracking'>('reflex');

  /* ---- 1. Reflex Reaction Time ---- */
  const [refState, setRefState] = useState<'idle' | 'waiting' | 'go' | 'early' | 'done'>('idle');
  const [refResults, setRefResults] = useState<number[]>([]);
  const goTimeRef = useRef<number>(0);
  const waitTimerRef = useRef<number | null>(null);

  const startReflex = () => {
    if (waitTimerRef.current) window.clearTimeout(waitTimerRef.current);
    setRefState('waiting');
    const delay = 1400 + Math.random() * 2400;
    waitTimerRef.current = window.setTimeout(() => {
      goTimeRef.current = performance.now();
      setRefState('go');
    }, delay);
  };

  const handleReflexClick = () => {
    if (refState === 'idle' || refState === 'early' || refState === 'done') {
      if (refState === 'done') setRefResults([]);
      startReflex();
    } else if (refState === 'waiting') {
      if (waitTimerRef.current) window.clearTimeout(waitTimerRef.current);
      setRefState('early');
    } else if (refState === 'go') {
      const ms = Math.round(performance.now() - goTimeRef.current);
      setRefResults((prev) => {
        const next = [...prev, ms];
        if (next.length >= 5) setRefState('done');
        else startReflex();
        return next;
      });
    }
  };

  useEffect(() => () => { if (waitTimerRef.current) window.clearTimeout(waitTimerRef.current); }, []);

  const avgReflex = refResults.length ? Math.round(refResults.reduce((a, b) => a + b, 0) / refResults.length) : null;
  const bestReflex = refResults.length ? Math.min(...refResults) : null;

  /* ---- 2. Gridshot 30s ---- */
  const [gridRunning, setGridRunning] = useState(false);
  const [gridTimeLeft, setGridTimeLeft] = useState(30);
  const [gridHits, setGridHits] = useState(0);
  const [gridMisses, setGridMisses] = useState(0);
  const [targets, setTargets] = useState<TargetDot[]>([]);
  const nextIdRef = useRef(1);

  const spawnTarget = (): TargetDot => ({
    id: nextIdRef.current++,
    x: 12 + Math.random() * 76,
    y: 16 + Math.random() * 68,
  });

  const startGrid = () => {
    setGridHits(0);
    setGridMisses(0);
    setGridTimeLeft(30);
    setTargets([spawnTarget(), spawnTarget(), spawnTarget()]);
    setGridRunning(true);
  };

  useEffect(() => {
    if (!gridRunning) return;
    const id = window.setInterval(() => {
      setGridTimeLeft((t) => {
        if (t <= 1) {
          setGridRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gridRunning]);

  const hitTarget = (tid: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!gridRunning) return;
    setGridHits((h) => h + 1);
    setTargets((prev) => prev.map((t) => (t.id === tid ? spawnTarget() : t)));
  };

  /* ---- 3. Shooter III Stick Tracking ---- */
  const [trackRunning, setTrackRunning] = useState(false);
  const [trackTime, setTrackTime] = useState(20);
  const [orbPos, setOrbPos] = useState({ x: 50, y: 50 });
  const [cursorPos, setCursorPos] = useState({ x: 50, y: 50 });
  const [trackStats, setTrackStats] = useState({ on: 0, total: 0 });
  const orbRef = useRef({ x: 50, y: 50, vx: 0.45, vy: 0.32 });
  const cursorRef = useRef({ x: 50, y: 50 });
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!trackRunning) return;
    let raf = 0;
    const step = () => {
      const o = orbRef.current;
      o.x += o.vx;
      o.y += o.vy;
      if (o.x < 12 || o.x > 88) o.vx *= -1;
      if (o.y < 14 || o.y > 86) o.vy *= -1;

      const s = stateRef.current;
      const sx = Math.abs(s?.proc.rx ?? 0) > Math.abs(s?.proc.lx ?? 0) ? (s?.proc.rx ?? 0) : (s?.proc.lx ?? 0);
      const sy = Math.abs(s?.proc.ry ?? 0) > Math.abs(s?.proc.ly ?? 0) ? (s?.proc.ry ?? 0) : (s?.proc.ly ?? 0);
      const c = cursorRef.current;
      c.x = Math.max(4, Math.min(96, c.x + sx * 1.45));
      c.y = Math.max(4, Math.min(96, c.y - sy * 1.45));

      const dist = Math.hypot(c.x - o.x, c.y - o.y);
      const onTarget = dist <= 8.5;

      setOrbPos({ x: o.x, y: o.y });
      setCursorPos({ x: c.x, y: c.y });
      setTrackStats((prev) => ({ on: prev.on + (onTarget ? 1 : 0), total: prev.total + 1 }));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const timer = window.setInterval(() => {
      setTrackTime((t) => {
        if (t <= 1) {
          setTrackRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
    };
  }, [trackRunning]);

  const startTracking = () => {
    orbRef.current = { x: 50, y: 50, vx: 0.48, vy: 0.34 };
    cursorRef.current = { x: 50, y: 50 };
    setTrackStats({ on: 0, total: 0 });
    setTrackTime(20);
    setTrackRunning(true);
  };

  const trackPct = trackStats.total > 0 ? Math.round((trackStats.on / trackStats.total) * 100) : 0;
  const gridAcc = gridHits + gridMisses > 0 ? Math.round((gridHits / (gridHits + gridMisses)) * 100) : 100;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-white">Aim & Refleks Laboratuvarı</h1>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            Razer Viper V3 tıklama hızı ve Fantech Shooter III Hall-Effect nişan takip testi
          </p>
        </div>

        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'reflex', label: 'Reaksiyon (ms)' },
            { value: 'gridshot', label: 'Viper Gridshot' },
            { value: 'tracking', label: 'Stick Takip' },
          ]}
        />
      </div>

      {mode === 'reflex' && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <div className="hw-panel rounded-xl p-4">
              <span className="hw-label block">TUR</span>
              <div className="text-2xl font-mono tnum font-semibold text-white mt-1">{refResults.length} / 5</div>
            </div>
            <div className="hw-panel rounded-xl p-4">
              <span className="hw-label block">ORTALAMA</span>
              <div className="text-2xl font-mono tnum font-semibold text-[#FF4D2E] mt-1">
                {avgReflex !== null ? `${avgReflex} ms` : '—'}
              </div>
            </div>
            <div className="hw-panel rounded-xl p-4">
              <span className="hw-label block">EN İYİ</span>
              <div className="text-2xl font-mono tnum font-semibold text-emerald-400 mt-1">
                {bestReflex !== null ? `${bestReflex} ms` : '—'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onMouseDown={handleReflexClick}
            className={`w-full h-[320px] rounded-2xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer select-none ${
              refState === 'go'
                ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black'
                : refState === 'waiting'
                  ? 'bg-[#17171c] border-white/10 text-zinc-300'
                  : refState === 'early'
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                    : 'hw-panel text-white hover:border-white/20'
            }`}
          >
            <div className="text-2xl font-bold tracking-tight">
              {refState === 'idle' && 'Başlamak İçin Tıkla'}
              {refState === 'waiting' && 'Turuncu Olmasını Bekle...'}
              {refState === 'go' && 'ŞİMDİ TIKLA!'}
              {refState === 'early' && 'Çok Erken! Tekrar Denemek İçin Tıkla'}
              {refState === 'done' && `Tamamlandı · Ortalama ${avgReflex} ms (Yeniden Başla)`}
            </div>
            {refResults.length > 0 && (
              <div className="flex gap-2 mt-2">
                {refResults.map((r, i) => (
                  <span
                    key={i}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-mono tnum ${
                      refState === 'go' ? 'bg-black/20 text-black' : 'bg-black/40 text-zinc-200'
                    }`}
                  >
                    {r} ms
                  </span>
                ))}
              </div>
            )}
          </button>
        </div>
      )}

      {mode === 'gridshot' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="grid grid-cols-3 gap-3 flex-1">
              <div className="hw-panel rounded-xl px-4 py-3">
                <span className="hw-label block">SÜRE</span>
                <div className="text-xl font-mono tnum font-semibold text-white">{gridTimeLeft} sn</div>
              </div>
              <div className="hw-panel rounded-xl px-4 py-3">
                <span className="hw-label block">İSABET</span>
                <div className="text-xl font-mono tnum font-semibold text-[#FF4D2E]">{gridHits}</div>
              </div>
              <div className="hw-panel rounded-xl px-4 py-3">
                <span className="hw-label block">DOĞRULUK</span>
                <div className="text-xl font-mono tnum font-semibold text-emerald-400">{gridAcc}%</div>
              </div>
            </div>
            <button
              onClick={startGrid}
              className="flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {gridRunning ? 'Yeniden Başlat' : 'Testi Başlat'}
            </button>
          </div>

          <div
            onMouseDown={() => {
              if (gridRunning) setGridMisses((m) => m + 1);
            }}
            className="relative w-full h-[360px] hw-panel rounded-2xl overflow-hidden cursor-crosshair select-none"
          >
            {!gridRunning && gridTimeLeft === 30 && (
              <div className="absolute inset-0 flex items-center justify-center text-[13px] text-zinc-500">
                Viper V3 ile 30 saniyede en yüksek hedef sayısına ulaşın
              </div>
            )}
            {gridRunning &&
              targets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onMouseDown={(e) => hitTarget(t.id, e)}
                  style={{ left: `${t.x}%`, top: `${t.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FF4D2E] border-2 border-white shadow-[0_0_20px_rgba(255,77,46,0.55)] hover:scale-105 transition-transform cursor-crosshair"
                />
              ))}
          </div>
        </div>
      )}

      {mode === 'tracking' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="grid grid-cols-2 gap-3 flex-1 max-w-md">
              <div className="hw-panel rounded-xl px-4 py-3">
                <span className="hw-label block">KALAN SÜRE</span>
                <div className="text-xl font-mono tnum font-semibold text-white">{trackTime} sn</div>
              </div>
              <div className="hw-panel rounded-xl px-4 py-3">
                <span className="hw-label block">TAKİP İSABETİ</span>
                <div className="text-xl font-mono tnum font-semibold text-[#FF4D2E]">{trackPct}%</div>
              </div>
            </div>
            <button
              onClick={startTracking}
              className="px-4 py-3 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] cursor-pointer"
            >
              {trackRunning ? 'Yeniden Başlat' : 'Stick Takibini Başlat'}
            </button>
          </div>

          <div className="relative w-full h-[360px] hw-panel rounded-2xl overflow-hidden">
            {!trackRunning && trackTime === 20 && (
              <div className="absolute inset-0 flex items-center justify-center text-[13px] text-zinc-500">
                Shooter III Sol veya Sağ Stick ile beyaz nişangâhı hareketli hedefin üzerinde tutun
              </div>
            )}
            {/* Moving Target Orb */}
            <div
              style={{ left: `${orbPos.x}%`, top: `${orbPos.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-[#FF4D2E]/25 border-2 border-[#FF4D2E]"
            />
            {/* Shooter III Stick Crosshair */}
            <div
              style={{ left: `${cursorPos.x}%`, top: `${cursorPos.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center shadow-[0_0_12px_rgba(255,255,255,0.6)]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
