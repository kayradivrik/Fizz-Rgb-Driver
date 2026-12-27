import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  HardDrive,
  Wifi,
  Globe,
  Power,
  Shield,
  Zap,
  RefreshCw,
  FolderOpen,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import {
  DnsBenchmarkReport,
  EnergyStats,
  NetworkMonitorReport,
  SmartDiskInfo,
  StartupItem,
  TelemetrySample,
} from '../types';
import { HwSwitch, SegmentedControl } from './ui';

type LabSection = 'telemetry' | 'network' | 'startup';

function buildPath(points: number[], maxVal: number, w = 520, h = 112): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const y = h - 8 - (Math.min(points[0], maxVal) / Math.max(1, maxVal)) * (h - 16);
    return `M 0 ${y.toFixed(1)} L ${w} ${y.toFixed(1)}`;
  }
  return points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - 8 - (Math.min(Math.max(0, v), maxVal) / Math.max(1, maxVal)) * (h - 16);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export const SystemLabTab: React.FC = () => {
  const [section, setSection] = useState<LabSection>('telemetry');

  // 1-Hour Telemetry & Energy & SMART
  const [history, setHistory] = useState<TelemetrySample[]>([]);
  const [energy, setEnergy] = useState<EnergyStats | null>(null);
  const [rateInput, setRateInput] = useState('2.59');
  const [smartDisks, setSmartDisks] = useState<SmartDiskInfo[]>([]);
  const [loadingSmart, setLoadingSmart] = useState(false);

  // Network & DNS
  const [net, setNet] = useState<NetworkMonitorReport | null>(null);
  const [dns, setDns] = useState<DnsBenchmarkReport | null>(null);
  const [testingDns, setTestingDns] = useState(false);
  const [applyingDns, setApplyingDns] = useState('');
  const [dnsNotice, setDnsNotice] = useState('');

  // Startup & Restore Point
  const [startupItems, setStartupItems] = useState<StartupItem[]>([]);
  const [loadingStartup, setLoadingStartup] = useState(false);
  const [creatingRestore, setCreatingRestore] = useState(false);
  const [restoreNotice, setRestoreNotice] = useState('');

  const loadTelemetry = useCallback(async () => {
    const [h, e] = await Promise.all([
      window.shooter3?.getTelemetryHistory(),
      window.shooter3?.getEnergyStats(),
    ]);
    if (h) setHistory(h);
    if (e) {
      setEnergy(e);
      setRateInput(String(e.ratePerKwh));
    }
  }, []);

  const loadSmart = useCallback(async () => {
    setLoadingSmart(true);
    const list = await window.shooter3?.getSmartDisks();
    if (list) setSmartDisks(list);
    setLoadingSmart(false);
  }, []);

  const loadNetwork = useCallback(async () => {
    const rep = await window.shooter3?.getNetworkMonitor();
    if (rep) setNet(rep);
  }, []);

  const runDnsTest = useCallback(async () => {
    setTestingDns(true);
    const rep = await window.shooter3?.benchmarkDns();
    if (rep) setDns(rep);
    setTestingDns(false);
  }, []);

  const loadStartup = useCallback(async () => {
    setLoadingStartup(true);
    const list = await window.shooter3?.listStartupApps();
    if (list) setStartupItems(list);
    setLoadingStartup(false);
  }, []);

  useEffect(() => {
    if (section === 'telemetry') {
      loadTelemetry();
      loadSmart();
      const id = window.setInterval(loadTelemetry, 4000);
      return () => window.clearInterval(id);
    }
    if (section === 'network') {
      loadNetwork();
      if (!dns) runDnsTest();
      const id = window.setInterval(loadNetwork, 3500);
      return () => window.clearInterval(id);
    }
    if (section === 'startup') {
      loadStartup();
    }
  }, [section, loadTelemetry, loadSmart, loadNetwork, runDnsTest, loadStartup, dns]);

  const handleApplyDns = async (servers: string[] | 'dhcp', label: string) => {
    setApplyingDns(label);
    const res = await window.shooter3?.setDns({ servers });
    setApplyingDns('');
    if (res?.ok) {
      setDnsNotice(`${label} uygulandı (DNS önbelleği temizlendi)`);
      setTimeout(() => setDnsNotice(''), 4500);
      runDnsTest();
    } else {
      setDnsNotice(res?.error || 'DNS değiştirilemedi (UAC onayı gerekli)');
      setTimeout(() => setDnsNotice(''), 4500);
    }
  };

  const handleKillNetApp = async (name: string) => {
    await window.shooter3?.killNetApp(name);
    setTimeout(loadNetwork, 400);
  };

  const handleToggleStartup = async (item: StartupItem, enable: boolean) => {
    setStartupItems((prev) => prev.map((x) => (x.name === item.name && x.scope === item.scope ? { ...x, enabled: enable } : x)));
    await window.shooter3?.toggleStartupApp({ name: item.name, enable });
    loadStartup();
  };

  const handleCreateRestore = async () => {
    setCreatingRestore(true);
    setRestoreNotice('');
    const res = await window.shooter3?.createRestorePoint();
    setCreatingRestore(false);
    if (res?.ok) {
      setRestoreNotice(`Windows Geri Yükleme Noktası oluşturuldu: ${res.description}`);
    } else {
      setRestoreNotice('Geri yükleme noktası iptal edildi veya yönetici izni verilmedi.');
    }
  };

  const latest = history[history.length - 1];
  const gpuTemps = history.map((x) => x.gpuTemp);
  const gpuFans = history.map((x) => x.gpuFan);
  const gpuPowers = history.map((x) => x.gpuPower);
  const cpuLoads = history.map((x) => x.cpuLoad);
  const maxTemp = gpuTemps.length ? Math.max(...gpuTemps) : 0;
  const maxPower = gpuPowers.length ? Math.max(...gpuPowers) : 0;
  const spanMin = history.length > 1 ? Math.max(1, Math.round((history[history.length - 1].ts - history[0].ts) / 60000)) : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-white">Sistem & Ağ Labı</h1>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            1 saatlik telemetri grafiği, NVMe S.M.A.R.T., güç/maliyet, ağ ping hırsızı, DNS ve başlangıç yönetimi
          </p>
        </div>

        <SegmentedControl
          value={section}
          onChange={setSection}
          options={[
            { value: 'telemetry', label: 'Telemetri & SSD' },
            { value: 'network', label: 'Ağ & DNS' },
            { value: 'startup', label: 'Başlangıç & Yedek' },
          ]}
        />
      </div>

      {/* SECTION 1: 1-Hour Telemetry + Energy (kWh) + SSD S.M.A.R.T. */}
      {section === 'telemetry' && (
        <div className="space-y-5">
          {/* 1-Hour Multi-Metric Charts */}
          <div className="grid grid-cols-12 gap-5">
            {/* GPU Temp + Fan Chart */}
            <div className="col-span-12 lg:col-span-6 hw-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#FF4D2E]" />
                  <h2 className="text-[13px] font-semibold text-zinc-100">GPU Sıcaklık & Fan Geçmişi</h2>
                </div>
                <span className="text-[10.5px] font-mono text-zinc-500">
                  Son {spanMin} dk · Maks {maxTemp}°C
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="hw-well rounded-xl px-3 py-2">
                  <span className="hw-label block">GPU °C</span>
                  <span className="text-[16px] font-mono font-semibold tnum text-[#FF4D2E]">
                    {latest ? `${latest.gpuTemp}°C` : '—'}
                  </span>
                </div>
                <div className="hw-well rounded-xl px-3 py-2">
                  <span className="hw-label block">FAN %</span>
                  <span className="text-[16px] font-mono font-semibold tnum text-sky-400">
                    {latest ? `${latest.gpuFan}%` : '—'}
                  </span>
                </div>
                <div className="hw-well rounded-xl px-3 py-2">
                  <span className="hw-label block">ÖRNEK</span>
                  <span className="text-[14px] font-mono tnum text-zinc-300">{history.length} / 900</span>
                </div>
              </div>

              <div className="hw-well rounded-xl p-2.5">
                <svg viewBox="0 0 520 112" className="w-full h-28">
                  <line x1="0" y1="28" x2="520" y2="28" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
                  <line x1="0" y1="56" x2="520" y2="56" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
                  <line x1="0" y1="84" x2="520" y2="84" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
                  <path d={buildPath(gpuFans, 100)} fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeOpacity="0.7" />
                  <path d={buildPath(gpuTemps, 95)} fill="none" stroke="#FF4D2E" strokeWidth="2.1" strokeLinejoin="round" />
                </svg>
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-600 px-1 mt-1">
                  <span>Turuncu: GPU °C (0–95°)</span>
                  <span>Mavi: Fan % (0–100%)</span>
                </div>
              </div>
            </div>

            {/* GPU Watt + CPU Load Chart */}
            <div className="col-span-12 lg:col-span-6 hw-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-[13px] font-semibold text-zinc-100">Güç (W) & CPU Yükü Geçmişi</h2>
                </div>
                <span className="text-[10.5px] font-mono text-zinc-500">
                  Zirve GPU {maxPower.toFixed(0)} W
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="hw-well rounded-xl px-3 py-2">
                  <span className="hw-label block">GPU GÜÇ</span>
                  <span className="text-[16px] font-mono font-semibold tnum text-emerald-400">
                    {latest ? `${latest.gpuPower.toFixed(0)}W` : '—'}
                  </span>
                </div>
                <div className="hw-well rounded-xl px-3 py-2">
                  <span className="hw-label block">CPU YÜK</span>
                  <span className="text-[16px] font-mono font-semibold tnum text-zinc-100">
                    {latest ? `${latest.cpuLoad}%` : '—'}
                  </span>
                </div>
                <div className="hw-well rounded-xl px-3 py-2">
                  <span className="hw-label block">SİSTEM W</span>
                  <span className="text-[16px] font-mono font-semibold tnum text-amber-400">
                    {latest ? `~${latest.sysPower.toFixed(0)}W` : '—'}
                  </span>
                </div>
              </div>

              <div className="hw-well rounded-xl p-2.5">
                <svg viewBox="0 0 520 112" className="w-full h-28">
                  <line x1="0" y1="28" x2="520" y2="28" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
                  <line x1="0" y1="56" x2="520" y2="56" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
                  <line x1="0" y1="84" x2="520" y2="84" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
                  <path d={buildPath(cpuLoads, 100)} fill="none" stroke="#e4e4e7" strokeWidth="1.6" strokeOpacity="0.65" />
                  <path d={buildPath(gpuPowers, Math.max(220, maxPower))} fill="none" stroke="#34d399" strokeWidth="2.1" strokeLinejoin="round" />
                </svg>
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-600 px-1 mt-1">
                  <span>Yeşil: GPU Watt</span>
                  <span>Beyaz: CPU %</span>
                </div>
              </div>
            </div>
          </div>

          {/* Energy & Cost Counter */}
          <div className="hw-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#FF4D2E]" />
                <div>
                  <h2 className="text-[13px] font-semibold text-zinc-100">Tahmini Güç (Watt / kWh) & Maliyet Sayacı</h2>
                  <p className="text-[11px] text-zinc-500">
                    Gerçek GPU Watt + tahmini anakart/CPU yüküne göre günlük ve aylık kWh birikimi
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <span>₺/kWh:</span>
                  <input
                    type="number"
                    step="0.05"
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    onBlur={async () => {
                      await window.shooter3?.setEnergyRate(Number(rateInput));
                      loadTelemetry();
                    }}
                    className="hw-well rounded-lg px-2 py-1 w-16 font-mono text-[12px] text-white text-center focus:outline-none focus:border-white/25"
                  />
                </label>
                <button
                  onClick={async () => {
                    await window.shooter3?.resetEnergyStats();
                    loadTelemetry();
                  }}
                  title="Sayacı Sıfırla"
                  className="p-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#1a1a20] border border-white/[0.06] text-zinc-400 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">ANLIK TAHMİNİ SİSTEM</span>
                <div className="text-xl font-mono font-semibold tnum text-white mt-1">
                  ~{energy ? energy.liveSystemW.toFixed(0) : '0'} W
                </div>
                <span className="text-[10.5px] font-mono text-zinc-500">
                  GPU: {energy ? energy.liveGpuW.toFixed(1) : '0'} W
                </span>
              </div>
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">BUGÜN TÜKETİM</span>
                <div className="text-xl font-mono font-semibold tnum text-emerald-400 mt-1">
                  {energy ? energy.todayKwh.toFixed(3) : '0.000'} kWh
                </div>
                <span className="text-[10.5px] font-mono text-zinc-500">
                  ≈ {energy ? energy.todayCost.toFixed(2) : '0.00'} ₺
                </span>
              </div>
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">BU AY KAYITLI</span>
                <div className="text-xl font-mono font-semibold tnum text-zinc-100 mt-1">
                  {energy ? energy.monthKwh.toFixed(3) : '0.000'} kWh
                </div>
                <span className="text-[10.5px] font-mono text-zinc-500">
                  ≈ {energy ? energy.monthCost.toFixed(2) : '0.00'} ₺
                </span>
              </div>
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">30 GÜN TAHMİNİ</span>
                <div className="text-xl font-mono font-semibold tnum text-[#FF4D2E] mt-1">
                  {energy ? energy.projectedMonthKwh.toFixed(1) : '0.0'} kWh
                </div>
                <span className="text-[10.5px] font-mono text-zinc-500">
                  ≈ {energy ? energy.projectedMonthCost.toFixed(1) : '0.0'} ₺ / ay
                </span>
              </div>
            </div>
          </div>

          {/* SSD / NVMe S.M.A.R.T. Health & Temp */}
          <div className="hw-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#FF4D2E]" />
                <div>
                  <h2 className="text-[13px] font-semibold text-zinc-100">SSD / NVMe S.M.A.R.T. Sağlığı & Sıcaklığı</h2>
                  <p className="text-[11px] text-zinc-500">Fiziksel disk sağlık durumu, aşınma yüzdesi ve sıcaklık sensörleri</p>
                </div>
              </div>
              <button
                onClick={loadSmart}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSmart ? 'animate-spin' : ''}`} />
                Yenile
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {smartDisks.map((d) => {
                const healthy = d.health.toLowerCase() === 'healthy';
                const healthPct = d.wearPct !== null ? Math.max(0, 100 - d.wearPct) : null;
                const hot = d.tempC !== null && d.tempC >= 65;
                return (
                  <div key={d.name} className="hw-well rounded-xl p-4 space-y-3 border border-white/[0.06]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-white truncate">{d.name}</div>
                        <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                          {d.bus} · {d.media} · {d.sizeGb} GB
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[10.5px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${
                          healthy
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                            : 'bg-[#FF4D2E]/15 border-[#FF4D2E]/40 text-[#FF4D2E]'
                        }`}
                      >
                        {healthy ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                        {healthy ? 'Sağlıklı' : d.health}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11.5px]">
                      <div className="bg-[#0e0e12] rounded-lg px-2.5 py-2 border border-white/[0.04]">
                        <span className="hw-label block">SAĞLIK</span>
                        <span className="font-mono font-semibold tnum text-emerald-400">
                          {healthPct !== null ? `%${healthPct}` : healthy ? 'İyi' : 'Kontrol'}
                        </span>
                      </div>
                      <div className="bg-[#0e0e12] rounded-lg px-2.5 py-2 border border-white/[0.04]">
                        <span className="hw-label block">SICAKLIK</span>
                        <span className={`font-mono font-semibold tnum ${hot ? 'text-[#FF4D2E]' : 'text-zinc-200'}`}>
                          {d.tempC !== null ? `${d.tempC}°C` : 'Yönetici Gerekli'}
                        </span>
                      </div>
                      <div className="bg-[#0e0e12] rounded-lg px-2.5 py-2 border border-white/[0.04]">
                        <span className="hw-label block">ÇALIŞMA</span>
                        <span className="font-mono tnum text-zinc-300">
                          {d.powerOnHours !== null ? `${d.powerOnHours} sa` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Network ("Ping Hırsızı") & Real UDP DNS Benchmark */}
      {section === 'network' && (
        <div className="grid grid-cols-12 gap-5">
          {/* Network Bandwidth & Active Apps */}
          <div className="col-span-12 lg:col-span-7 hw-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wifi className="w-4 h-4 text-[#FF4D2E]" />
                <div>
                  <h2 className="text-[13px] font-semibold text-zinc-100">Ağ (Ping Hırsızı) Monitörü</h2>
                  <p className="text-[11px] text-zinc-500">
                    {net?.adapter || 'Adaptör okunuyor...'} · Arka planda bağlantı açan uygulamalar
                  </p>
                </div>
              </div>
              <button
                onClick={loadNetwork}
                className="p-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.06] text-zinc-400 hover:text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">İNDİRME (ANLIK)</span>
                <div className="text-2xl font-mono font-semibold tnum text-emerald-400 mt-1">
                  {net ? net.downMbps.toFixed(2) : '0.00'} <span className="text-[12px] text-zinc-500">Mbps</span>
                </div>
              </div>
              <div className="hw-well rounded-xl p-3.5">
                <span className="hw-label block">YÜKLEME (ANLIK)</span>
                <div className="text-2xl font-mono font-semibold tnum text-sky-400 mt-1">
                  {net ? net.upMbps.toFixed(2) : '0.00'} <span className="text-[12px] text-zinc-500">Mbps</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              {(net?.apps ?? []).length === 0 ? (
                <div className="hw-well rounded-xl p-4 text-[12px] text-zinc-500">
                  Aktif dış ağ bağlantısı olan kullanıcı uygulaması bulunamadı.
                </div>
              ) : (
                net?.apps.map((app) => (
                  <div
                    key={app.name}
                    className="hw-well rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 border border-white/[0.05]"
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-zinc-100 truncate">{app.name}</div>
                      <div className="text-[10.5px] font-mono text-zinc-500">
                        {app.conns} aktif soket · {app.memMb} MB RAM
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-[11.5px] font-mono tnum ${
                          app.ioKbps > 500 ? 'text-[#FF4D2E] font-semibold' : 'text-zinc-400'
                        }`}
                      >
                        {app.ioKbps >= 1024 ? `${(app.ioKbps / 1024).toFixed(1)} MB/s` : `${app.ioKbps.toFixed(0)} KB/s`}
                      </span>
                      <button
                        onClick={() => handleKillNetApp(app.name)}
                        title="Uygulamayı Kapat"
                        className="p-1.5 rounded-lg bg-[#16161b] hover:bg-[#FF4D2E] text-zinc-400 hover:text-black transition cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* DNS Benchmark & 1-Click Switcher */}
          <div className="col-span-12 lg:col-span-5 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#FF4D2E]" />
                  <div>
                    <h2 className="text-[13px] font-semibold text-zinc-100">DNS Hız Kıyaslayıcı</h2>
                    <p className="text-[10.5px] font-mono text-zinc-500">
                      Mevcut: {dns?.currentDns?.length ? dns.currentDns.join(', ') : 'Otomatik (ISP)'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={runDnsTest}
                  disabled={testingDns}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-zinc-300 text-[11px] cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${testingDns ? 'animate-spin' : ''}`} />
                  Test Et
                </button>
              </div>

              {dnsNotice && (
                <div className="rounded-xl px-3 py-2 bg-emerald-500/10 border border-emerald-500/30 text-[11.5px] text-emerald-400">
                  {dnsNotice}
                </div>
              )}

              <div className="space-y-2">
                {(dns?.providers ?? []).map((p, idx) => {
                  const isCurrent = dns?.currentDns?.includes(p.primary);
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl p-3 border flex items-center justify-between gap-2 ${
                        isCurrent ? 'bg-[#17171d] border-[#FF4D2E]/50' : 'bg-[#0a0a0c] border-white/[0.06]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] font-semibold text-zinc-100">{p.name}</span>
                          {idx === 0 && p.avgMs !== null && (
                            <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                              EN HIZLI
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] font-mono text-zinc-500 mt-0.5">
                          {p.primary} / {p.secondary}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-[12px] font-mono font-semibold tnum text-white">
                          {p.avgMs !== null ? `${p.avgMs} ms` : '—'}
                        </span>
                        <button
                          onClick={() => handleApplyDns([p.primary, p.secondary], p.name)}
                          disabled={applyingDns !== ''}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                            isCurrent
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                              : 'bg-[#1a1a20] hover:bg-[#FF4D2E] hover:text-black border-white/10 text-zinc-200'
                          }`}
                        >
                          {applyingDns === p.name ? '...' : isCurrent ? 'Aktif' : 'Seç'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              onClick={() => handleApplyDns('dhcp', 'Otomatik (ISP DHCP)')}
              disabled={applyingDns !== ''}
              className="w-full py-2 rounded-xl bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-zinc-300 text-[12px] font-medium cursor-pointer transition"
            >
              Otomatik DNS'e (ISP / DHCP) Dön
            </button>
          </div>
        </div>
      )}

      {/* SECTION 3: Windows Startup Manager & System Restore Point */}
      {section === 'startup' && (
        <div className="grid grid-cols-12 gap-5">
          {/* Startup Manager */}
          <div className="col-span-12 lg:col-span-8 hw-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Power className="w-4 h-4 text-[#FF4D2E]" />
                <div>
                  <h2 className="text-[13px] font-semibold text-zinc-100">Windows Başlangıç (Startup) Yöneticisi</h2>
                  <p className="text-[11px] text-zinc-500">
                    Kullanıcı başlangıç programlarını %100 geri alınabilir şekilde aç/kapat
                  </p>
                </div>
              </div>
              <button
                onClick={loadStartup}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStartup ? 'animate-spin' : ''}`} />
                Yenile
              </button>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {startupItems.length === 0 ? (
                <div className="hw-well rounded-xl p-4 text-[12px] text-zinc-500">
                  {loadingStartup ? 'Başlangıç uygulamaları taranıyor...' : 'Başlangıç girdisi bulunamadı.'}
                </div>
              ) : (
                startupItems.map((item) => (
                  <div
                    key={`${item.scope}-${item.name}`}
                    className="hw-well rounded-xl px-4 py-3 flex items-center justify-between gap-4 border border-white/[0.05]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[12.5px] font-semibold text-zinc-100 truncate">{item.name}</span>
                        <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-zinc-500 uppercase">
                          {item.scope === 'user' ? 'Kullanıcı' : 'Sistem'}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-mono text-zinc-600 truncate mt-0.5">{item.command}</div>
                    </div>

                    {item.scope === 'user' ? (
                      <div className="shrink-0">
                        <HwSwitch checked={item.enabled} onChange={(en) => handleToggleStartup(item, en)} />
                      </div>
                    ) : (
                      <span className="text-[10.5px] font-mono text-zinc-600 shrink-0">Salt Okunur</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* System Restore Point & Crash Logs */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            <div className="hw-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                <h2 className="text-[13px] font-semibold text-zinc-100">Windows Geri Yükleme Noktası</h2>
              </div>
              <p className="text-[11.5px] text-zinc-400 leading-relaxed">
                Config Doktoru veya DNS değişikliği yapmadan önce tek tıkla güvenli Windows sistem yedeği oluşturur (UAC yönetici onayı ister).
              </p>
              <button
                onClick={handleCreateRestore}
                disabled={creatingRestore}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold text-[12px] transition cursor-pointer"
              >
                {creatingRestore ? 'Oluşturuluyor...' : 'Geri Yükleme Noktası Oluştur'}
              </button>
              {restoreNotice && (
                <div className="hw-well rounded-xl p-3 text-[11px] text-zinc-300">{restoreNotice}</div>
              )}
            </div>

            <div className="hw-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-zinc-300" />
                <h2 className="text-[13px] font-semibold text-zinc-100">Teşhis & Hata Günlükleri</h2>
              </div>
              <p className="text-[11.5px] text-zinc-500 leading-relaxed">
                Gear Studio tüm beklenmeyen hataları ve sistem olaylarını yerel `AppData/logs/app.log` dosyasına kaydeder.
              </p>
              <button
                onClick={() => window.shooter3?.openLogs()}
                className="w-full py-2 rounded-xl bg-[#16161c] hover:bg-[#1f1f27] border border-white/[0.08] text-zinc-200 text-[12px] font-medium cursor-pointer transition"
              >
                Log Klasörünü Aç
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
