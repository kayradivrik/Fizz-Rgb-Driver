import React, { useEffect, useState } from 'react';
import {
  Cpu,
  HardDrive,
  Fan,
  Thermometer,
  Zap,
  Gamepad2,
  Film,
  Moon,
  Music2,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { AppConfig, ControllerState, PcHardwareStats, TabId } from '../types';

interface Props {
  state: ControllerState | null;
  config: AppConfig;
  onApplyScene: (sceneId: 'gaming' | 'cinema' | 'night' | 'music') => void;
  onNavigate: (tab: TabId) => void;
}

const SCENES: {
  id: 'gaming' | 'cinema' | 'night' | 'music';
  title: string;
  summary: string;
  tags: string[];
  icon: any;
}[] = [
  {
    id: 'gaming',
    title: 'Oyun Sahnesi',
    summary: 'Maksimum performans, sıfır çakışma',
    tags: ['FPS Pro', 'CS2 RGB', 'Viper F13 PTT', 'OSD'],
    icon: Gamepad2,
  },
  {
    id: 'cinema',
    title: 'Film & Koltuk',
    summary: 'Uzaktan kontrol ve ekran senkronu',
    tags: ['PC Modu', 'Ambilight', 'Medya'],
    icon: Film,
  },
  {
    id: 'music',
    title: 'Müzik & Ritm',
    summary: 'WASAPI ses ekolayzeri ve bas titreşimi',
    tags: ['Ekolayzer', 'Bas-Haptik', 'PC Modu'],
    icon: Music2,
  },
  {
    id: 'night',
    title: 'Gece & Odak',
    summary: 'Loş ışık, sessiz ve sakin çalışma',
    tags: ['K617 %15', 'Titreşim %0', 'OSD Kapalı'],
    icon: Moon,
  },
];

export const HomeDashboardTab: React.FC<Props> = ({ state, config, onApplyScene, onNavigate }) => {
  const [pc, setPc] = useState<PcHardwareStats | null>(null);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const res = await window.shooter3?.getPcStats();
      if (alive && res) setPc(res);
    };
    poll();
    const id = window.setInterval(poll, 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const gpu = pc?.gpu;
  const cpu = pc?.cpu;
  const ram = pc?.ram;
  const disks = pc?.disks ?? [];
  const fans = pc?.fans ?? [];

  const pcieOptimal = gpu ? gpu.pcieWidthCurrent >= gpu.pcieWidthMax : true;

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-white">Sistem & Masa Kontrolü</h1>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            Canlı RTX 3060 Ti, işlemci, disk telemetrisi ve tek tıkla masa sahneleri
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>Canlı 2 sn yenileme</span>
        </div>
      </div>

      {/* Row 1: RTX 3060 Ti Hero Showcase (7 cols) + CPU/RAM/Disks (5 cols) */}
      <div className="grid grid-cols-12 gap-5 items-stretch">
        {/* RTX 3060 Ti Card */}
        <div className="col-span-12 xl:col-span-7 hw-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="hw-label block">EKRAN KARTI</span>
              <h2 className="text-[16px] font-semibold text-white mt-0.5">
                {gpu?.name || 'NVIDIA GeForce RTX 3060 Ti'}
              </h2>
            </div>

            {/* PCIe Lane Badge (x16 / x8 / x4 / x2 check!) */}
            {gpu && (
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${
                  pcieOptimal
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                    : 'bg-[#FF4D2E]/15 border-[#FF4D2E]/40 text-[#FF4D2E]'
                }`}
              >
                {pcieOptimal ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                <span>
                  PCIe x{gpu.pcieWidthCurrent} / x{gpu.pcieWidthMax} · Gen {gpu.pcieGenCurrent}→{gpu.pcieGenMax}
                </span>
              </div>
            )}
          </div>

          {/* Real MSI RTX 3060 Ti Visual + Live Key Stats */}
          <div className="grid grid-cols-12 gap-4 items-center">
            <div className="col-span-12 sm:col-span-6 flex items-center justify-center">
              <img
                src="./assets/rtx-3060ti.png"
                alt="MSI GeForce RTX 3060 Ti"
                draggable={false}
                className="w-full max-w-[270px] object-contain drop-shadow-[0_20px_32px_rgba(0,0,0,0.85)] select-none"
              />
            </div>

            <div className="col-span-12 sm:col-span-6 grid grid-cols-2 gap-2.5">
              <div className="hw-well rounded-xl p-3">
                <div className="flex items-center gap-1 text-zinc-500 text-[10px] font-semibold tracking-wider uppercase">
                  <Thermometer className="w-3 h-3 text-[#FF4D2E]" />
                  GPU SICAKLIK
                </div>
                <div className="text-2xl font-mono font-semibold tnum text-white mt-1">
                  {gpu ? `${gpu.tempC}°C` : '—'}
                </div>
              </div>

              <div className="hw-well rounded-xl p-3">
                <div className="flex items-center gap-1 text-zinc-500 text-[10px] font-semibold tracking-wider uppercase">
                  <Fan className="w-3 h-3 text-zinc-400" />
                  GPU FAN
                </div>
                <div className="text-2xl font-mono font-semibold tnum text-white mt-1">
                  {gpu ? (gpu.fanPct === 0 ? '0%' : `${gpu.fanPct}%`) : '—'}
                </div>
                <div className="text-[10px] text-zinc-500">
                  {gpu ? (gpu.fanPct === 0 ? 'Zero-RPM Sessiz' : 'Aktif Soğutma') : ''}
                </div>
              </div>

              <div className="hw-well rounded-xl p-3">
                <div className="flex items-center gap-1 text-zinc-500 text-[10px] font-semibold tracking-wider uppercase">
                  <Zap className="w-3 h-3 text-amber-400" />
                  GÜÇ / YÜK
                </div>
                <div className="text-[15px] font-mono font-semibold tnum text-zinc-100 mt-1">
                  {gpu ? `${gpu.powerW} W` : '—'}
                </div>
                <div className="text-[10px] font-mono tnum text-zinc-500">
                  {gpu ? `%${gpu.loadPct} yük · Max ${gpu.powerLimitW}W` : ''}
                </div>
              </div>

              <div className="hw-well rounded-xl p-3">
                <span className="hw-label block">SAAT HIZI</span>
                <div className="text-[15px] font-mono font-semibold tnum text-zinc-100 mt-1">
                  {gpu ? `${gpu.coreMhz} MHz` : '—'}
                </div>
                <div className="text-[10px] font-mono tnum text-zinc-500">
                  {gpu ? `Mem ${gpu.memMhz} MHz` : ''}
                </div>
              </div>
            </div>
          </div>

          {/* VRAM Bar */}
          <div className="space-y-1.5 pt-2 border-t border-white/[0.05]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">VRAM Kullanımı</span>
              <span className="font-mono tnum text-zinc-200">
                {gpu
                  ? `${(gpu.vramUsedMb / 1024).toFixed(2)} / ${(gpu.vramTotalMb / 1024).toFixed(0)} GB (${Math.round(
                      (gpu.vramUsedMb / Math.max(1, gpu.vramTotalMb)) * 100
                    )}%)`
                  : '—'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full bg-[#FF4D2E] transition-[width] duration-300"
                style={{
                  width: gpu ? `${Math.min(100, (gpu.vramUsedMb / Math.max(1, gpu.vramTotalMb)) * 100)}%` : '0%',
                }}
              />
            </div>
          </div>
        </div>

        {/* Right 5 cols: CPU, RAM, Fans & Storage Disks */}
        <div className="col-span-12 xl:col-span-5 flex flex-col gap-5">
          {/* CPU + RAM Card */}
          <div className="hw-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="hw-label block">İŞLEMCİ & BELLEK</span>
                <h3 className="text-[14px] font-semibold text-white truncate mt-0.5">
                  {cpu?.model || 'İşlemci Okunuyor...'}
                </h3>
              </div>
              <Cpu className="w-4 h-4 text-zinc-500 shrink-0 mt-1" />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="hw-well rounded-xl p-3">
                <span className="hw-label block">CPU YÜK</span>
                <div className="text-xl font-mono font-semibold tnum text-white mt-0.5">
                  {cpu ? `${cpu.loadPct}%` : '—'}
                </div>
              </div>
              <div className="hw-well rounded-xl p-3">
                <span className="hw-label block">CPU ISI</span>
                <div className="text-xl font-mono font-semibold tnum text-[#FF4D2E] mt-0.5">
                  {cpu?.tempC != null ? `${cpu.tempC}°C` : 'N/A'}
                </div>
              </div>
              <div className="hw-well rounded-xl p-3">
                <span className="hw-label block">RAM</span>
                <div className="text-xl font-mono font-semibold tnum text-zinc-100 mt-0.5">
                  {ram ? `${ram.usedPct}%` : '—'}
                </div>
              </div>
            </div>

            {ram && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-500">
                    {cpu ? `${cpu.threads} İzlek · ${(cpu.speedMhz / 1000).toFixed(2)} GHz` : ''}
                  </span>
                  <span className="font-mono tnum text-zinc-300">
                    {ram.usedGb} / {ram.totalGb} GB
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div className="h-full bg-zinc-200 transition-[width] duration-300" style={{ width: `${ram.usedPct}%` }} />
                </div>
              </div>
            )}

            {cpu && cpu.tempC == null && (
              <p className="text-[10.5px] text-zinc-500">
                Ryzen CPU diyot sıcaklığı için arka planda LibreHardwareMonitor açık olduğunda otomatik okunur.
              </p>
            )}

            {fans.length > 0 && (
              <div className="pt-2 border-t border-white/[0.05] grid grid-cols-2 gap-2">
                {fans.map((f) => (
                  <div key={f.name} className="hw-well rounded-lg px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-zinc-500 truncate">{f.name}</span>
                    <span className="font-mono tnum text-zinc-200">{f.rpm} RPM</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Storage Disks Card */}
          <div className="hw-panel rounded-2xl p-5 space-y-3.5 flex-1">
            <div className="flex items-center justify-between">
              <span className="hw-label">DEPOLAMA & DİSK ALANI</span>
              <HardDrive className="w-4 h-4 text-zinc-500" />
            </div>

            {disks.length === 0 ? (
              <div className="text-[12px] text-zinc-500">Diskler taranıyor...</div>
            ) : (
              <div className="space-y-3">
                {disks.map((d) => (
                  <div key={d.drive} className="hw-well rounded-xl p-3 space-y-1.5">
                    <div className="flex items-baseline justify-between text-[12px]">
                      <span className="font-mono font-bold text-white">{d.drive}</span>
                      <span className="font-mono tnum text-zinc-300">
                        <b className="text-emerald-400">{d.freeGb} GB</b> boş / {d.totalGb} GB
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full transition-[width] duration-300"
                        style={{
                          width: `${d.usedPct}%`,
                          backgroundColor: d.usedPct > 88 ? '#FF4D2E' : '#e4e4e7',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: One-Click Scenes (Tek Tıkla Sahne Sistemi) */}
      <div className="hw-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-semibold text-white">Tek Tıkla Masa Sahneleri</h2>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Shooter III, Redragon K617 ve Razer Viper V3 ayarlarını aynı anda değiştir
            </p>
          </div>
          <span className="hw-label">3 CİHAZ SENKRON</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SCENES.map((sc) => {
            const Icon = sc.icon;
            const active = config.activeSceneId === sc.id;
            return (
              <button
                key={sc.id}
                onClick={() => onApplyScene(sc.id)}
                className={`text-left p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-3 ${
                  active
                    ? 'bg-[#1c1c22] border-[#FF4D2E]'
                    : 'bg-[#0a0a0c] border-white/[0.06] hover:border-white/20'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center">
                    <Icon className={`w-4 h-4 ${active ? 'text-[#FF4D2E]' : 'text-zinc-300'}`} />
                  </div>
                  {active && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#FF4D2E]/15 text-[#FF4D2E]">
                      AKTİF
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-white">{sc.title}</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">{sc.summary}</div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {sc.tags.map((tg) => (
                    <span key={tg} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-zinc-400">
                      {tg}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Quick Connected Peripherals Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            name: 'Fantech Shooter III',
            status: state?.connected ? `Bağlı · ${Math.round(state.polling.hz)} Hz` : 'Bağlı Değil',
            online: Boolean(state?.connected),
            img: './assets/fantech-shooter3.png',
            tab: 'tester' as TabId,
          },
          {
            name: 'Redragon K617 Fizz',
            status: state?.kbd?.found ? `Bağlı · %${config.k617Rgb.brightness} RGB` : 'Bağlı Değil',
            online: Boolean(state?.kbd?.found),
            img: '',
            tab: 'k617_rgb' as TabId,
          },
          {
            name: 'Razer Viper V3 HyperSpeed',
            status: state?.mouse?.found ? `Bağlı · Peak ${Math.round(state.mouse.peakHz)} Hz` : 'Raw Input',
            online: Boolean(state?.mouse?.found),
            img: './assets/viper-v3-hyperspeed.png',
            tab: 'mouse' as TabId,
          },
        ].map((dev) => (
          <button
            key={dev.name}
            onClick={() => onNavigate(dev.tab)}
            className="hw-panel rounded-xl px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:border-white/20 transition text-left group"
          >
            <div className="flex items-center gap-3 min-w-0">
              {dev.img ? (
                <img src={dev.img} alt={dev.name} className="w-10 h-10 object-contain shrink-0" />
              ) : (
                <div
                  className="w-10 h-10 rounded-lg bg-[#09090b] border border-white/[0.08] flex items-center justify-center shrink-0 text-[10px] font-mono text-zinc-400"
                  style={{ boxShadow: `inset 0 -2px 0 ${config.k617Rgb.primaryColor}` }}
                >
                  60%
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${dev.online ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                  <span className="text-[13px] font-semibold text-white truncate">{dev.name}</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-500 mt-0.5">{dev.status}</div>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-zinc-600 group-hover:text-white transition shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
};
