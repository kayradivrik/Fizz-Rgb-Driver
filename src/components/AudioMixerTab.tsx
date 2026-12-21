import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, RefreshCw } from 'lucide-react';
import { AudioSessionItem } from '../types';
import { HwSlider } from './ui';

export const AudioMixerTab: React.FC = () => {
  const [sessions, setSessions] = useState<AudioSessionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSessions = async () => {
    const list = await window.shooter3?.listAudioSessions();
    if (list) {
      // Deduplicate by pid
      const seen = new Map<number, AudioSessionItem>();
      for (const s of list) {
        if (!seen.has(s.pid) || s.active) seen.set(s.pid, s);
      }
      setSessions(Array.from(seen.values()));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSessions();
    const id = window.setInterval(loadSessions, 2500);
    return () => window.clearInterval(id);
  }, []);

  const handleVolume = (pid: number, volume: number) => {
    setSessions((prev) => prev.map((s) => (s.pid === pid ? { ...s, volume } : s)));
    window.shooter3?.setAppVolume({ pid, volume });
  };

  const handleMute = (pid: number, muted: boolean) => {
    setSessions((prev) => prev.map((s) => (s.pid === pid ? { ...s, muted } : s)));
    window.shooter3?.setAppMute({ pid, muted });
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-white">Uygulama Ses Mikseri</h1>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            Spotify, Discord, tarayıcı ve oyunların Windows WASAPI ses seviyelerini ayrı ayrı yönetin
          </p>
        </div>
        <button
          onClick={loadSessions}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1c1c22] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Yenile
        </button>
      </div>

      <div className="hw-panel rounded-2xl p-5">
        {loading ? (
          <div className="py-16 text-center text-[13px] text-zinc-500">Ses oturumları taranıyor...</div>
        ) : sessions.length === 0 ? (
          <div className="py-16 text-center text-[13px] text-zinc-500">
            Şu an ses çıkışı açık uygulama bulunamadı.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {sessions.map((s) => (
              <div
                key={s.pid}
                className="hw-well rounded-xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        s.muted ? 'bg-zinc-600' : s.active ? 'bg-emerald-400' : 'bg-zinc-500'
                      }`}
                    />
                    <span className="text-[13px] font-semibold text-white truncate">{s.name}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[12px] font-mono tnum text-zinc-300 w-9 text-right">
                      {s.muted ? '0%' : `${s.volume}%`}
                    </span>
                    <button
                      onClick={() => handleMute(s.pid, !s.muted)}
                      title={s.muted ? 'Sesi Aç' : 'Sessize Al'}
                      className={`p-1.5 rounded-lg border cursor-pointer transition ${
                        s.muted
                          ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black'
                          : 'bg-[#141418] border-white/[0.08] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {s.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <HwSlider
                  min={0}
                  max={100}
                  value={s.muted ? 0 : s.volume}
                  color={s.muted ? '#52525b' : '#FF4D2E'}
                  onChange={(v) => {
                    if (s.muted && v > 0) handleMute(s.pid, false);
                    handleVolume(s.pid, v);
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
