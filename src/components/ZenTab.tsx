import React, { useEffect, useRef, useState } from 'react';
import {
  CloudRain,
  Flame,
  Wind,
  Waves,
  Music,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Trash2,
  Moon,
} from 'lucide-react';
import { K617RgbSettings } from '../types';
import { zenAudio, ZenLayerId, ZenMixerState } from '../utils/zenAudio';
import { HwSlider, HwSwitch, SegmentedControl } from './ui';

interface Props {
  k617Rgb: K617RgbSettings;
  onChangeK617Rgb: (next: K617RgbSettings) => void;
  sendCommand: (cmd: string) => void;
}

const LAYERS: { id: ZenLayerId; label: string; desc: string; icon: any }[] = [
  { id: 'rain', label: 'Gece Yağmuru', desc: 'Yumuşak yağmur & damlalar', icon: CloudRain },
  { id: 'fireplace', label: 'Şömine Ateşi', desc: 'Sıcak odun çıtırtısı', icon: Flame },
  { id: 'brown', label: 'Brown Noise', desc: 'Zihni susturan derin frekans', icon: Waves },
  { id: 'wind', label: 'Gece Rüzgârı', desc: 'Yavaş esen orman meltemi', icon: Wind },
  { id: 'pad', label: 'Sıcak Ambient Pad', desc: 'Yumuşak Cmaj9 harmonik ses', icon: Music },
];

const AMBIENT_PRESETS: {
  id: string;
  name: string;
  sub: string;
  levels: Record<ZenLayerId, number>;
  k617?: { mode: number; primaryColor: string; secondaryColor: string; brightness: number; speed: number };
}[] = [
  {
    id: 'night_rain',
    name: 'Gece Yağmuru',
    sub: 'Yağmur + hafif rüzgâr',
    levels: { rain: 72, fireplace: 0, brown: 18, wind: 26, pad: 0 },
    k617: { mode: 17, primaryColor: '#38bdf8', secondaryColor: '#0c4a6e', brightness: 22, speed: 0.5 },
  },
  {
    id: 'cozy_fire',
    name: 'Şömine Başında',
    sub: 'Sıcak ateş + derin sessizlik',
    levels: { rain: 15, fireplace: 78, brown: 20, wind: 0, pad: 15 },
    k617: { mode: 7, primaryColor: '#ff7828', secondaryColor: '#3a1408', brightness: 24, speed: 0.45 },
  },
  {
    id: 'deep_focus',
    name: 'Derin Odak',
    sub: 'Brown noise + sıcak pad',
    levels: { rain: 0, fireplace: 0, brown: 68, wind: 10, pad: 34 },
    k617: { mode: 1, primaryColor: '#FF4D2E', secondaryColor: '#18181b', brightness: 16, speed: 0.5 },
  },
  {
    id: 'starlight',
    name: 'Sessiz Yıldızlar',
    sub: 'Ambient pad + gece esintisi',
    levels: { rain: 0, fireplace: 0, brown: 15, wind: 32, pad: 52 },
    k617: { mode: 18, primaryColor: '#a78bfa', secondaryColor: '#1e1b4b', brightness: 22, speed: 0.5 },
  },
];

type BreathPattern = 'box' | 'relax';

const BREATH_PHASES: Record<BreathPattern, { label: string; sec: number; expand: boolean }[]> = {
  box: [
    { label: 'Nefes Al', sec: 4, expand: true },
    { label: 'Tut', sec: 4, expand: true },
    { label: 'Yavaşça Ver', sec: 4, expand: false },
    { label: 'Dinlen', sec: 4, expand: false },
  ],
  relax: [
    { label: 'Nefes Al', sec: 4, expand: true },
    { label: 'Tut', sec: 7, expand: true },
    { label: 'Yavaşça Ver', sec: 8, expand: false },
  ],
};

const NOTE_STORAGE_KEY = 'gear_studio_zen_note_v1';

export const ZenTab: React.FC<Props> = ({ k617Rgb, onChangeK617Rgb, sendCommand }) => {
  const [audio, setAudio] = useState<ZenMixerState>(() => zenAudio.getState());
  const [activePreset, setActivePreset] = useState<string>('');
  const [syncK617, setSyncK617] = useState(true);
  const [hapticBreath, setHapticBreath] = useState(false);

  // Breathing Exercise
  const [breathPattern, setBreathPattern] = useState<BreathPattern>('box');
  const [breathActive, setBreathActive] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseLeft, setPhaseLeft] = useState(4);
  const [breathCycles, setBreathCycles] = useState(0);

  // Focus / Sleep Timer
  const [timerPresetMin, setTimerPresetMin] = useState<number>(15);
  const [timerLeftSec, setTimerLeftSec] = useState<number>(15 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [fadeOutOnEnd, setFadeOutOnEnd] = useState(true);

  // Brain Dump Scratchpad
  const [note, setNote] = useState<string>(() => {
    try {
      return localStorage.getItem(NOTE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const hapticRef = useRef(hapticBreath);
  hapticRef.current = hapticBreath;

  useEffect(() => zenAudio.subscribe(setAudio), []);

  // Save brain-dump note gently
  useEffect(() => {
    try {
      localStorage.setItem(NOTE_STORAGE_KEY, note);
    } catch {}
  }, [note]);

  // Breathing Timer Loop
  useEffect(() => {
    if (!breathActive) return;
    const phases = BREATH_PHASES[breathPattern];
    const id = window.setInterval(() => {
      setPhaseLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIdx((pIdx) => {
          const nextIdx = (pIdx + 1) % phases.length;
          if (nextIdx === 0) setBreathCycles((c) => c + 1);
          const nextPhase = phases[nextIdx];
          setPhaseLeft(nextPhase.sec);
          if (hapticRef.current) {
            // Whisper-gentle Shooter III haptic cue (eyes-closed rhythm!)
            const strength = nextPhase.expand ? 9500 : 6500;
            sendCommand(`RUMBLE 0 ${strength} 180`);
          }
          return nextIdx;
        });
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathActive, breathPattern, sendCommand]);

  // Focus / Sleep Countdown Loop
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerLeftSec((prev) => {
        if (prev > 1) return prev - 1;
        setTimerRunning(false);
        zenAudio.playSoftChime();
        if (fadeOutOnEnd) {
          zenAudio.setPlaying(false, 2.5);
        }
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, fadeOutOnEnd]);

  const handleSelectPreset = (p: (typeof AMBIENT_PRESETS)[number]) => {
    setActivePreset(p.id);
    zenAudio.applyPreset(p.levels, true);
    if (syncK617 && p.k617) {
      onChangeK617Rgb({
        ...k617Rgb,
        mode: p.k617.mode,
        primaryColor: p.k617.primaryColor,
        secondaryColor: p.k617.secondaryColor,
        brightness: p.k617.brightness,
        speed: p.k617.speed,
      });
    }
  };

  const toggleBreath = () => {
    if (breathActive) {
      setBreathActive(false);
      if (hapticBreath) sendCommand('PATTERN stop');
    } else {
      const first = BREATH_PHASES[breathPattern][0];
      setPhaseIdx(0);
      setPhaseLeft(first.sec);
      setBreathActive(true);
      if (hapticBreath) sendCommand('RUMBLE 0 9500 180');
    }
  };

  const changeBreathPattern = (pat: BreathPattern) => {
    setBreathPattern(pat);
    setPhaseIdx(0);
    setPhaseLeft(BREATH_PHASES[pat][0].sec);
  };

  const selectTimerMin = (min: number) => {
    setTimerPresetMin(min);
    setTimerLeftSec(min * 60);
    setTimerRunning(false);
  };

  const phases = BREATH_PHASES[breathPattern];
  const curPhase = phases[phaseIdx] ?? phases[0];
  const isExpanded = breathActive && curPhase.expand;

  const mm = String(Math.floor(timerLeftSec / 60)).padStart(2, '0');
  const ss = String(timerLeftSec % 60).padStart(2, '0');

  return (
    <div className="space-y-6 pb-8">
      {/* Quiet Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[20px] font-semibold tracking-tight text-white">Kafa Dinleme</h1>
            <span
              className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono px-2.5 py-0.5 rounded-full border ${
                audio.playing
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-500'
              }`}
            >
              <Moon className="w-3 h-3" />
              {audio.playing ? 'Ortam Sesi Çalıyor' : 'Sessiz'}
            </span>
          </div>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            %100 çevrimdışı ortam ses mikseri, rehberli nefes ritmi ve sıcak K617 gece ambiyansı
          </p>
        </div>

        <button
          onClick={() => zenAudio.setPlaying(!audio.playing)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-semibold border transition cursor-pointer ${
            audio.playing
              ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black'
              : 'bg-[#17171c] hover:bg-[#1f1f27] border-white/10 text-white'
          }`}
        >
          {audio.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {audio.playing ? 'Sesleri Duraklat' : 'Ortamı Başlat'}
        </button>
      </div>

      {/* Row 1: 4 One-Click Mood Presets */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {AMBIENT_PRESETS.map((p) => {
          const active = activePreset === p.id && audio.playing;
          return (
            <button
              key={p.id}
              onClick={() => handleSelectPreset(p)}
              className={`hw-panel rounded-2xl p-4 text-left transition cursor-pointer border ${
                active
                  ? '!border-[#FF4D2E] !bg-[#171516]'
                  : 'hover:border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-white">{p.name}</span>
                {active && <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D2E]" />}
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">{p.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Row 2: Ambient Soundscape Mixer (7 cols) + Guided Breathing Canvas (5 cols) */}
      <div className="grid grid-cols-12 gap-5 items-stretch">
        {/* Ambient Sound Mixer */}
        <div className="col-span-12 lg:col-span-7 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FF4D2E]" />
                <h2 className="text-[13px] font-semibold text-zinc-100">Ortam Ses Mikseri</h2>
              </div>
              <div className="w-40">
                <HwSlider
                  label="Ana Ses"
                  valueText={`${audio.master}%`}
                  min={0}
                  max={100}
                  value={audio.master}
                  onChange={(v) => zenAudio.setMaster(v)}
                />
              </div>
            </div>

            <div className="space-y-3">
              {LAYERS.map(({ id, label, desc, icon: Icon }) => {
                const val = audio.levels[id];
                return (
                  <div
                    key={id}
                    className={`rounded-xl px-3.5 py-3 border transition ${
                      val > 0 && audio.playing
                        ? 'bg-[#15151a] border-white/10'
                        : 'bg-[#0a0a0c] border-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePreset('');
                          zenAudio.setLayer(id, val > 0 ? 0 : 55);
                        }}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition cursor-pointer ${
                          val > 0
                            ? 'bg-[#FF4D2E]/15 border-[#FF4D2E]/40 text-[#FF4D2E]'
                            : 'bg-[#111114] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                        }`}
                        title={val > 0 ? 'Kapat' : 'Aç'}
                      >
                        <Icon className="w-4 h-4" />
                      </button>

                      <div className="flex-1 min-w-0">
                        <HwSlider
                          label={`${label} · ${desc}`}
                          valueText={`${val}%`}
                          min={0}
                          max={100}
                          value={val}
                          color={val > 0 ? '#FF4D2E' : '#52525b'}
                          onChange={(v) => {
                            setActivePreset('');
                            zenAudio.setLayer(id, v);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.05]">
            <HwSwitch
              checked={syncK617}
              onChange={setSyncK617}
              label="K617 Klavye Gece Ambiyansı Senkronu"
              sublabel="Hazır ortam seçildiğinde klavyeyi kısık (%16–24) sakin renge geçirir"
            />
          </div>
        </div>

        {/* Guided Breathing Circle */}
        <div className="col-span-12 lg:col-span-5 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-semibold text-zinc-100">Nefes Ritmi</h2>
              <p className="text-[11px] text-zinc-500">
                {breathCycles > 0 ? `${breathCycles} döngü tamamlandı` : 'Zihni ve nabzı yavaşlat'}
              </p>
            </div>
            <SegmentedControl
              compact
              value={breathPattern}
              onChange={changeBreathPattern}
              options={[
                { value: 'box', label: '4-4-4-4' },
                { value: 'relax', label: '4-7-8' },
              ]}
            />
          </div>

          {/* Calm Minimalist Breathing Ring */}
          <div className="flex-1 flex flex-col items-center justify-center py-6">
            <button
              type="button"
              onClick={toggleBreath}
              className="relative w-48 h-48 flex items-center justify-center cursor-pointer group focus:outline-none"
            >
              {/* Outer subtle guide ring */}
              <div className="absolute inset-0 rounded-full border border-white/[0.07]" />
              {/* Soft breathing sphere */}
              <div
                style={{
                  transform: isExpanded ? 'scale(1)' : 'scale(0.58)',
                  transitionDuration: `${breathActive ? curPhase.sec : 0.6}s`,
                }}
                className={`w-44 h-44 rounded-full transition-transform ease-in-out flex items-center justify-center ${
                  breathActive
                    ? 'bg-[radial-gradient(circle,rgba(255,77,46,0.22)_0%,rgba(255,77,46,0.06)_58%,transparent_100%)] border border-[#FF4D2E]/40'
                    : 'bg-[#141418] border border-white/[0.08] group-hover:border-white/20'
                }`}
              />
              {/* Center Text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[15px] font-semibold text-white tracking-tight">
                  {breathActive ? curPhase.label : 'Başla'}
                </span>
                <span className="text-[26px] font-mono font-semibold tnum text-[#FF4D2E] mt-0.5">
                  {breathActive ? `${phaseLeft}` : '·'}
                </span>
                <span className="text-[10px] text-zinc-500 mt-1">
                  {breathActive ? 'Durdurmak için tıkla' : breathPattern === 'box' ? 'Kutu Nefesi' : 'Derin Gevşeme'}
                </span>
              </div>
            </button>
          </div>

          <div className="pt-3 border-t border-white/[0.05]">
            <HwSwitch
              checked={hapticBreath}
              onChange={setHapticBreath}
              label="Shooter III Haptik Nefes İpucu"
              sublabel="Gözün kapalıyken her nefes geçişinde koldan çok hafif titreşim verir"
            />
          </div>
        </div>
      </div>

      {/* Row 3: Focus / Sleep Timer (5 cols) + Brain Dump Scratchpad (7 cols) */}
      <div className="grid grid-cols-12 gap-5">
        {/* Focus / Sleep Timer */}
        <div className="col-span-12 lg:col-span-5 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-zinc-100">Dinlenme & Uyku Sayacı</h2>
            <div className="flex items-center gap-1">
              {[10, 15, 25, 30].map((m) => (
                <button
                  key={m}
                  onClick={() => selectTimerMin(m)}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono border transition cursor-pointer ${
                    timerPresetMin === m
                      ? 'bg-[#1e1e24] border-white/20 text-white'
                      : 'bg-[#0a0a0c] border-white/[0.06] text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {m}dk
                </button>
              ))}
            </div>
          </div>

          <div className="hw-well rounded-xl py-5 flex flex-col items-center justify-center gap-3">
            <div className="text-4xl font-mono font-semibold tnum tracking-tight text-white">
              {mm}:{ss}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (timerLeftSec === 0) setTimerLeftSec(timerPresetMin * 60);
                  setTimerRunning(!timerRunning);
                }}
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[12px] font-semibold transition cursor-pointer ${
                  timerRunning
                    ? 'bg-white/10 text-white hover:bg-white/15'
                    : 'bg-white text-black hover:bg-zinc-200'
                }`}
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {timerRunning ? 'Duraklat' : 'Başlat'}
              </button>
              <button
                onClick={() => {
                  setTimerRunning(false);
                  setTimerLeftSec(timerPresetMin * 60);
                }}
                className="p-2 rounded-lg bg-[#141418] hover:bg-[#1e1e24] border border-white/[0.06] text-zinc-400 hover:text-white cursor-pointer transition"
                title="Sıfırla"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <HwSwitch
            checked={fadeOutOnEnd}
            onChange={setFadeOutOnEnd}
            label="Süre Bitince Sesleri Yavaşça Kıs"
            sublabel="Yumuşak çan sesiyle birlikte ortam sesini kapatır"
          />
        </div>

        {/* Minimal Brain Dump Note */}
        <div className="col-span-12 lg:col-span-7 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[13px] font-semibold text-zinc-100">Zihin Boşalt</h2>
              <p className="text-[11px] text-zinc-500">
                Aklında dönenleri buraya bırak, sadece bu cihazda saklanır
              </p>
            </div>
            {note.trim().length > 0 && (
              <button
                onClick={() => setNote('')}
                className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-[#FF4D2E] px-2.5 py-1 rounded-lg hover:bg-white/[0.04] transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Temizle
              </button>
            )}
          </div>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Aklındaki düşünceleri, yapılacakları veya sadece rahatlamak için birkaç satır yaz..."
            rows={6}
            className="w-full flex-1 hw-well rounded-xl p-3.5 text-[13px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 resize-none focus:outline-none focus:border-white/20"
          />
        </div>
      </div>
    </div>
  );
};
