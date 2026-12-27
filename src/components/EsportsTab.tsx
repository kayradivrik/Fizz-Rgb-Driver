import React, { useCallback, useEffect, useState } from 'react';
import {
  Zap,
  ShieldCheck,
  AlertTriangle,
  Info,
  RefreshCw,
  Trash2,
  Activity,
  Clock,
  CheckCircle2,
  Wrench,
  HardDrive,
  Monitor,
  Lock,
} from 'lucide-react';
import {
  CacheCategoryItem,
  EsportsSettings,
  HealthCheckReport,
  HeavyAppItem,
  TimerResolutionState,
} from '../types';
import { HwSlider, HwSwitch, SegmentedControl } from './ui';

interface Props {
  esports: EsportsSettings;
  foregroundExe: string;
  autoEsportsActive: boolean;
  onChangeEsports: (next: EsportsSettings) => void;
  onToggleMasterEsports: (enabled: boolean) => void;
}

const HUD_HOTKEYS = ['Alt+Shift+H', 'Alt+Shift+F', 'Ctrl+Shift+H', 'F10'];

export const EsportsTab: React.FC<Props> = ({
  esports,
  foregroundExe,
  autoEsportsActive,
  onChangeEsports,
  onToggleMasterEsports,
}) => {
  const [timerState, setTimerState] = useState<TimerResolutionState | null>(null);
  const [health, setHealth] = useState<HealthCheckReport | null>(null);
  const [heavyApps, setHeavyApps] = useState<HeavyAppItem[]>([]);
  const [selectedProcs, setSelectedProcs] = useState<Record<string, boolean>>({});
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [fixingId, setFixingId] = useState<string>('');
  const [cleaningRam, setCleaningRam] = useState(false);
  const [cleanNotice, setCleanNotice] = useState('');
  const [caches, setCaches] = useState<CacheCategoryItem[]>([]);
  const [selectedCaches, setSelectedCaches] = useState<Record<string, boolean>>({});
  const [scanningCache, setScanningCache] = useState(false);
  const [cleaningCache, setCleaningCache] = useState(false);
  const [cacheNotice, setCacheNotice] = useState('');
  const [curDisplay, setCurDisplay] = useState<{ width: number; height: number; hz: number } | null>(null);
  const [hasTargetRes, setHasTargetRes] = useState<boolean>(true);
  const [stretchedNotice, setStretchedNotice] = useState('');
  const [creatingRestore, setCreatingRestore] = useState(false);

  const checkDisplayModes = useCallback(async () => {
    const [cur, modes] = await Promise.all([
      window.shooter3?.getCurrentDisplay(),
      window.shooter3?.listDisplayModes(),
    ]);
    if (cur?.ok && cur.width && cur.height) {
      setCurDisplay({ width: cur.width, height: cur.height, hz: cur.hz || 180 });
    }
    if (Array.isArray(modes)) {
      const ok = modes.some(
        (m) => m.width === esports.stretched.gameWidth && m.height === esports.stretched.gameHeight
      );
      setHasTargetRes(ok);
    }
  }, [esports.stretched.gameWidth, esports.stretched.gameHeight]);

  const scanCaches = useCallback(async () => {
    setScanningCache(true);
    const list = await window.shooter3?.scanSystemCaches();
    if (list) {
      setCaches(list);
      setSelectedCaches((prev) => {
        const next: Record<string, boolean> = {};
        for (const c of list) {
          next[c.id] = prev[c.id] !== undefined ? prev[c.id] : c.defaultChecked;
        }
        return next;
      });
    }
    setScanningCache(false);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoadingHealth(true);
    const [rep, apps, tm] = await Promise.all([
      window.shooter3?.runHealthCheck(),
      window.shooter3?.listHeavyApps(),
      window.shooter3?.getTimerResolution(),
    ]);
    if (rep) setHealth(rep);
    if (tm) setTimerState(tm);
    if (apps) {
      setHeavyApps(apps);
      setSelectedProcs((prev) => {
        const next: Record<string, boolean> = {};
        for (const a of apps) {
          // Pre-select browsers by default, leave Discord/Spotify unchecked unless user picks them
          const defaultSel = ['firefox', 'chrome', 'msedge', 'opera', 'brave', 'EpicWebHelper'].includes(a.proc);
          next[a.proc] = prev[a.proc] !== undefined ? prev[a.proc] : defaultSel;
        }
        return next;
      });
    }
    setLoadingHealth(false);
  }, []);

  useEffect(() => {
    refreshAll();
    scanCaches();
    checkDisplayModes();
  }, [refreshAll, scanCaches, checkDisplayModes, esports.enabled, esports.lockTimer05]);

  const handleApplyFortniteStretched = async () => {
    const res = await window.shooter3?.applyFortniteStretched({
      width: esports.stretched.gameWidth,
      height: esports.stretched.gameHeight,
      windowedFullscreen: esports.stretched.windowedFullscreen,
      lockReadOnly: esports.stretched.lockIniReadOnly,
    });
    if (res?.ok) {
      setStretchedNotice(
        `Fortnite ${res.width}×${res.height} (${res.mode === 1 ? 'Pencereli Tam Ekran' : 'Tam Ekran'})${res.readOnly ? ' · Salt Okunur Kilitli' : ''} kaydedildi!`
      );
    } else {
      setStretchedNotice(res?.error || 'Fortnite INI güncellenemedi.');
    }
    setTimeout(() => setStretchedNotice(''), 6000);
  };

  const handleRestorePoint = async () => {
    setCreatingRestore(true);
    const res = await window.shooter3?.createRestorePoint();
    setCreatingRestore(false);
    setStretchedNotice(res?.ok ? `Geri Yükleme Noktası oluşturuldu (${res.description})` : 'Geri yükleme iptal edildi.');
    setTimeout(() => setStretchedNotice(''), 5000);
  };

  const handleCleanCaches = async () => {
    const ids = Object.entries(selectedCaches)
      .filter(([, checked]) => checked)
      .map(([id]) => id);
    if (ids.length === 0) return;
    setCleaningCache(true);
    const res = await window.shooter3?.cleanSystemCaches(ids);
    if (res?.ok) {
      setCacheNotice(
        `${res.deletedFiles} dosya silindi · ${res.freedMb.toFixed(1)} MB alan açıldı (kilitli dosyalar güvenle atlandı)`
      );
      setTimeout(() => setCacheNotice(''), 5000);
    }
    await scanCaches();
    setCleaningCache(false);
  };

  const handleFix = async (id: string) => {
    setFixingId(id);
    await window.shooter3?.fixHealthItem(id);
    await refreshAll();
    setFixingId('');
  };

  const handleCleanRam = async () => {
    const procs = Object.entries(selectedProcs)
      .filter(([, checked]) => checked)
      .map(([proc]) => proc);
    if (procs.length === 0) return;
    setCleaningRam(true);
    const res = await window.shooter3?.closeHeavyApps(procs);
    if (res?.ok) {
      setCleanNotice(
        res.freedMb > 0
          ? `${procs.length} uygulama kapatıldı · ~${res.freedMb} MB RAM boşaltıldı`
          : `${procs.length} uygulama kapatıldı`
      );
      setTimeout(() => setCleanNotice(''), 4000);
    }
    await refreshAll();
    setCleaningRam(false);
  };

  const isEffectivelyActive = esports.enabled || autoEsportsActive;
  const fixableCount = health?.items.filter((i) => i.fixable).length ?? 0;
  const okCount = health?.items.filter((i) => i.status === 'ok').length ?? 0;
  const totalChecks = health?.items.length ?? 0;
  const selectedMb = heavyApps.reduce((sum, a) => sum + (selectedProcs[a.proc] ? a.memMb : 0), 0);
  const selectedCacheMb = caches.reduce((sum, c) => sum + (selectedCaches[c.id] ? c.sizeMb : 0), 0);
  const totalCacheMb = caches.reduce((sum, c) => sum + c.sizeMb, 0);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[20px] font-semibold tracking-tight text-white">E-Spor Performans Merkezi</h1>
            <span
              className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono px-2.5 py-0.5 rounded-full border ${
                isEffectivelyActive
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-500'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isEffectivelyActive ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
              {esports.enabled ? 'E-Spor Modu · AKTİF' : autoEsportsActive ? 'Otomatik Oyun Modu' : 'Standart'}
            </span>
          </div>
          <p className="text-[12px] text-zinc-500 mt-0.5">
            0.5 ms hassas zamanlayıcı, sıfır arka plan yükü, config doktoru ve oyun içi mini performans barı
          </p>
        </div>

        <button
          onClick={() => onToggleMasterEsports(!esports.enabled)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-semibold border transition cursor-pointer ${
            esports.enabled
              ? 'bg-[#FF4D2E] border-[#FF4D2E] text-black'
              : 'bg-[#17171c] hover:bg-[#1f1f27] border-white/10 text-white'
          }`}
        >
          <Zap className="w-4 h-4" />
          {esports.enabled ? 'E-Spor Modunu Kapat' : 'E-Spor Modunu Başlat'}
        </button>
      </div>

      {/* Row 1: 0.5ms Timer + Zero-Overhead (7 cols) & Mini HUD (5 cols) */}
      <div className="grid grid-cols-12 gap-5">
        {/* Left: Timer + Zero Overhead + RAM Cleaner */}
        <div className="col-span-12 lg:col-span-7 hw-panel rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#FF4D2E]" />
              <h2 className="text-[13px] font-semibold text-zinc-100">0.5 ms Zamanlayıcı & Sıfır Yük Modu</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-mono text-zinc-500">
                {timerState?.locked ? 'KİLİTLİ' : 'VARSAYILAN'}
              </span>
              <span
                className={`text-[13px] font-mono font-semibold tnum px-2.5 py-0.5 rounded-lg border ${
                  timerState?.locked
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-[#0a0a0c] border-white/[0.06] text-zinc-200'
                }`}
              >
                {timerState ? `${timerState.currentMs.toFixed(3)} ms` : '—'}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <HwSwitch
              checked={esports.lockTimer05}
              onChange={(lockTimer05) => onChangeEsports({ ...esports, lockTimer05 })}
              label="0.5 ms Hassas Zamanlayıcı (NtSetTimerResolution)"
              sublabel="E-Spor Modu aktifken Windows çekirdek zamanlayıcısını 0.500 ms'e kilitler (0% CPU)"
            />
            <HwSwitch
              checked={esports.zeroOverhead}
              onChange={(zeroOverhead) => onChangeEsports({ ...esports, zeroOverhead })}
              label="Sıfır Arka Plan Yükü (Zero-Overhead)"
              sublabel="Oyun süresince Gear Studio'nun WMI/PowerShell sensör sorgularını tamamen duraklatır"
            />
            <HwSwitch
              checked={esports.staticK617InGame}
              onChange={(staticK617InGame) => onChangeEsports({ ...esports, staticK617InGame })}
              label="Oyun Sırasında K617'yi Sabit Moda Al"
              sublabel="60 FPS RGB/Ambilight animasyonunu durdurup USB/CPU kesmelerini sıfırlar, çıkınca geri açar"
            />
            <HwSwitch
              checked={esports.autoOnGame}
              onChange={(autoOnGame) => onChangeEsports({ ...esports, autoOnGame })}
              label="Oyun Açılınca Otomatik Devreye Gir"
              sublabel={`İzlenenler: Fortnite, CS2, Valorant, Apex, Rocket League${foregroundExe ? ` · Aktif: ${foregroundExe}` : ''}`}
            />
          </div>

          {/* Background RAM Cleaner */}
          <div className="pt-4 border-t border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[12.5px] font-semibold text-zinc-200">Oyun Öncesi RAM & Arka Plan Temizleyici</h3>
                <p className="text-[11px] text-zinc-500">Yalnızca işaretlediğin ağır uygulamaları güvenle kapatır</p>
              </div>
              <button
                onClick={refreshAll}
                className="p-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.06] text-zinc-400 hover:text-white transition cursor-pointer"
                title="Listeyi Yenile"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {heavyApps.length === 0 ? (
              <div className="hw-well rounded-xl px-3.5 py-3 text-[12px] text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Arka planda ağır tarayıcı veya gereksiz uygulama görünmüyor — RAM temiz.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                  {heavyApps.map((appItem) => {
                    const checked = Boolean(selectedProcs[appItem.proc]);
                    return (
                      <label
                        key={appItem.proc}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-[12px] cursor-pointer transition ${
                          checked
                            ? 'bg-[#1a1a20] border-[#FF4D2E]/50 text-white'
                            : 'bg-[#0a0a0c] border-white/[0.05] text-zinc-400 hover:border-white/15'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedProcs((prev) => ({ ...prev, [appItem.proc]: e.target.checked }))
                            }
                            className="accent-[#FF4D2E] rounded cursor-pointer"
                          />
                          <span className="truncate font-medium">{appItem.label}</span>
                        </div>
                        <span className="font-mono tnum text-[11px] text-zinc-400 shrink-0">
                          {appItem.memMb} MB
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-zinc-500">
                    {cleanNotice ? (
                      <span className="text-emerald-400 font-medium">{cleanNotice}</span>
                    ) : (
                      `Seçili: ~${selectedMb} MB RAM`
                    )}
                  </span>
                  <button
                    onClick={handleCleanRam}
                    disabled={cleaningRam || selectedMb === 0}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1c1c22] hover:bg-[#FF4D2E] hover:text-black disabled:opacity-40 border border-white/[0.08] text-zinc-100 text-[11.5px] font-semibold transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {cleaningRam ? 'Temizleniyor...' : 'Seçilenleri Kapat'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Click-Through In-Game Mini Performance HUD */}
        <div className="col-span-12 lg:col-span-5 hw-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#FF4D2E]" />
                <h2 className="text-[13px] font-semibold text-zinc-100">Oyun İçi Mini Performans Barı</h2>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.05] text-zinc-400">
                {esports.hud.hotkey}
              </span>
            </div>

            {/* Live Visual Preview of the Mini HUD Pill */}
            <div className="hw-well rounded-xl p-4 flex flex-col items-center justify-center gap-2.5 border border-white/[0.06]">
              <span className="text-[10px] uppercase tracking-wider text-zinc-600">CANLI ÖNİZLEME</span>
              <div
                style={{ opacity: Math.max(0.4, esports.hud.opacity / 100) }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#09090b] border border-white/10 font-mono text-[10.5px] tnum text-zinc-200 shadow-lg"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${timerState?.locked ? 'bg-emerald-400' : 'bg-[#FF4D2E]'}`} />
                <span className="text-emerald-400">GPU 44°C</span>
                <span className="text-zinc-700">|</span>
                <span>FAN 0RPM</span>
                <span className="text-zinc-700">|</span>
                <span>VRAM 1.8G</span>
                <span className="text-zinc-700">|</span>
                <span>CPU 18%</span>
                <span className="text-zinc-700">|</span>
                <span>RAM 54%</span>
              </div>
              <span className="text-[10.5px] text-zinc-500 text-center">
                Tıklamayı engellemez · Oyun üstünde kalır · Kısayolla anında aç/kapa
              </span>
            </div>

            <HwSwitch
              checked={esports.hud.enabled}
              onChange={(enabled) => onChangeEsports({ ...esports, hud: { ...esports.hud, enabled } })}
              label="Mini HUD Barını Göster"
              sublabel="RTX 3060 Ti °C, Fan %, VRAM, CPU %, RAM % ve saat bilgisi"
            />

            <div className="space-y-1.5">
              <span className="text-[11.5px] text-zinc-400 block">Ekran Köşesi</span>
              <SegmentedControl
                compact
                value={esports.hud.corner}
                onChange={(corner) => onChangeEsports({ ...esports, hud: { ...esports.hud, corner } })}
                options={[
                  { value: 'top-left', label: 'Sol Üst' },
                  { value: 'top-right', label: 'Sağ Üst' },
                  { value: 'bottom-left', label: 'Sol Alt' },
                  { value: 'bottom-right', label: 'Sağ Alt' },
                ]}
              />
            </div>

            <HwSlider
              label="Opaklık"
              valueText={`${esports.hud.opacity}%`}
              min={45}
              max={100}
              value={esports.hud.opacity}
              onChange={(opacity) => onChangeEsports({ ...esports, hud: { ...esports.hud, opacity } })}
            />

            <div className="space-y-1.5">
              <span className="text-[11.5px] text-zinc-400 block">Oyun İçi Aç / Kapa Kısayolu</span>
              <div className="grid grid-cols-2 gap-1.5">
                {HUD_HOTKEYS.map((hk) => {
                  const active = esports.hud.hotkey === hk;
                  return (
                    <button
                      key={hk}
                      onClick={() => onChangeEsports({ ...esports, hud: { ...esports.hud, hotkey: hk } })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border transition cursor-pointer ${
                        active
                          ? 'bg-[#1d1d23] border-[#FF4D2E] text-white'
                          : 'bg-[#0a0a0c] border-white/[0.06] text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {hk}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-zinc-500 pt-3 border-t border-white/[0.05]">
            * Tam Ekran (Exclusive Fullscreen) DX11 oyunlarda Windows overlay'i gizleyebilir; Pencereli Tam Ekran'da her zaman üstte görünür.
          </div>
        </div>
      </div>

      {/* Row 2: Fortnite Stretched Auto Resolution / Hz Switcher */}
      <div className="hw-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-4 h-4 text-[#FF4D2E]" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[13.5px] font-semibold text-zinc-100">
                  Oyun Bazlı Otomatik Stretched Çözünürlük (Fortnite 1440×1080)
                </h2>
                <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-300">
                  Şu an: {curDisplay ? `${curDisplay.width}×${curDisplay.height} @ ${curDisplay.hz}Hz` : '—'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Fortnite öne geldiğinde ekranı {esports.stretched.gameWidth}×{esports.stretched.gameHeight} @ {esports.stretched.gameHz}Hz stretched yapar; Alt+Tab veya oyundan çıkınca masaüstünü anında {esports.stretched.desktopWidth}×{esports.stretched.desktopHeight} döndürür
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleApplyFortniteStretched}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FF4D2E] hover:bg-[#ff6247] text-black font-semibold text-[12px] cursor-pointer transition"
            >
              <Lock className="w-3.5 h-3.5" />
              Fortnite INI'yi 1440×1080 Kilitle
            </button>
            <button
              onClick={async () => {
                await window.shooter3?.restoreDesktopDisplay({
                  width: esports.stretched.desktopWidth,
                  height: esports.stretched.desktopHeight,
                  hz: esports.stretched.desktopHz,
                });
                checkDisplayModes();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer transition"
            >
              Masaüstüne (1920×1080) Dön
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 space-y-2.5">
            <HwSwitch
              checked={esports.stretched.enabled}
              onChange={(enabled) =>
                onChangeEsports({ ...esports, stretched: { ...esports.stretched, enabled } })
              }
              label="Otomatik Çözünürlük Geçişi Aktif"
              sublabel={`Hedef: ${esports.stretched.targetExe} (Alt+Tab'da masaüstü 1920×1080 kalır)`}
            />
            <HwSwitch
              checked={esports.stretched.windowedFullscreen}
              onChange={(windowedFullscreen) =>
                onChangeEsports({ ...esports, stretched: { ...esports.stretched, windowedFullscreen } })
              }
              label="Fortnite Pencereli Tam Ekran (Windowed Fullscreen)"
              sublabel="GameUserSettings.ini içinde PreferredFullscreenMode=1 olarak ayarlanır"
            />
            <HwSwitch
              checked={esports.stretched.lockIniReadOnly}
              onChange={(lockIniReadOnly) =>
                onChangeEsports({ ...esports, stretched: { ...esports.stretched, lockIniReadOnly } })
              }
              label="INI Dosyasını Salt Okunur Kilitle (Read-Only)"
              sublabel="Fortnite'ın 1440×1080 çözünürlüğü sıfırlamasını engeller"
            />
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: '1440×1080 (4:3)', w: 1440, h: 1080 },
              { label: '1720×1080 (Pro)', w: 1720, h: 1080 },
              { label: '1656×1080', w: 1656, h: 1080 },
              { label: '1920×1080 (Doğal)', w: 1920, h: 1080 },
            ].map((pr) => {
              const active =
                esports.stretched.gameWidth === pr.w && esports.stretched.gameHeight === pr.h;
              return (
                <button
                  key={pr.label}
                  onClick={() =>
                    onChangeEsports({
                      ...esports,
                      stretched: { ...esports.stretched, gameWidth: pr.w, gameHeight: pr.h },
                    })
                  }
                  className={`px-3 py-2.5 rounded-xl border text-[11.5px] font-mono transition cursor-pointer ${
                    active
                      ? 'bg-[#1d1d23] border-[#FF4D2E] text-white'
                      : 'bg-[#0a0a0c] border-white/[0.06] text-zinc-400 hover:text-white'
                  }`}
                >
                  {pr.label}
                </button>
              );
            })}
            <div className="col-span-2 sm:col-span-4 hw-well rounded-xl px-3.5 py-2.5 flex items-center justify-between text-[11px]">
              <span className={hasTargetRes ? 'text-emerald-400' : 'text-amber-400'}>
                {hasTargetRes
                  ? `✓ ${esports.stretched.gameWidth}×${esports.stretched.gameHeight} monitöründe destekleniyor — anlık geçiş hazır.`
                  : `⚠ ${esports.stretched.gameWidth}×${esports.stretched.gameHeight} Windows listesinde yok — NVIDIA Denetim Masası → Özelleştir'den ekle.`}
              </span>
              <span className="font-mono text-zinc-500">{esports.stretched.gameHz} Hz</span>
            </div>
          </div>
        </div>

        {stretchedNotice && (
          <div className="rounded-xl px-3.5 py-2.5 bg-emerald-500/10 border border-emerald-500/25 text-[12px] text-emerald-400">
            {stretchedNotice}
          </div>
        )}
      </div>

      {/* Row 3: System Cache Cleaner */}
      <div className="hw-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-4 h-4 text-[#FF4D2E]" />
            <div>
              <h2 className="text-[13.5px] font-semibold text-zinc-100">Sistem Önbelleği Temizleyici</h2>
              <p className="text-[11px] text-zinc-500">
                Toplam <span className="font-mono tnum text-zinc-300">{totalCacheMb.toFixed(1)} MB</span> önbellek tespit edildi · Kişisel dosyalara ve oturumlara dokunmaz
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={scanCaches}
              disabled={scanningCache}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanningCache ? 'animate-spin' : ''}`} />
              Tara
            </button>
            <button
              onClick={handleCleanCaches}
              disabled={cleaningCache || selectedCacheMb <= 0}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FF4D2E] hover:bg-[#ff6247] disabled:opacity-40 text-black font-semibold text-[12px] cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {cleaningCache
                ? 'Temizleniyor...'
                : `Seçili Önbelleği Temizle (${selectedCacheMb.toFixed(1)} MB)`}
            </button>
          </div>
        </div>

        {cacheNotice && (
          <div className="rounded-xl px-3.5 py-2.5 bg-emerald-500/10 border border-emerald-500/25 text-[12px] text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{cacheNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {caches.map((c) => {
            const checked = Boolean(selectedCaches[c.id]);
            return (
              <label
                key={c.id}
                className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2 cursor-pointer transition ${
                  checked
                    ? 'bg-[#17171d] border-[#FF4D2E]/45'
                    : 'bg-[#0a0a0c] border-white/[0.06] hover:border-white/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setSelectedCaches((prev) => ({ ...prev, [c.id]: e.target.checked }))}
                      className="accent-[#FF4D2E] mt-0.5 cursor-pointer"
                    />
                    <span className="text-[12px] font-semibold text-zinc-100 leading-snug">{c.label}</span>
                  </div>
                  <span className="text-[11px] font-mono tnum text-[#FF4D2E] shrink-0">
                    {c.sizeMb.toFixed(1)} MB
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pl-5">
                  <span className="text-[10.5px] text-zinc-500 leading-snug">{c.note}</span>
                  <span className="text-[10px] font-mono tnum text-zinc-600 shrink-0">{c.files} dosya</span>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Row 3: Config Doctor (System Health Check) */}
      <div className="hw-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#FF4D2E]" />
            <div>
              <h2 className="text-[13.5px] font-semibold text-zinc-100">Sistem Sağlık Kontrolü (Config Doktoru)</h2>
              <p className="text-[11px] text-zinc-500">
                {totalChecks > 0
                  ? `${okCount} / ${totalChecks} gecikme kontrolü temiz · %100 EasyAntiCheat güvenli`
                  : 'Sistem taranıyor...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRestorePoint}
              disabled={creatingRestore}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-emerald-400 text-[12px] cursor-pointer transition"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {creatingRestore ? 'Yedekleniyor...' : 'Geri Yükleme Noktası'}
            </button>
            <button
              onClick={refreshAll}
              disabled={loadingHealth}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a0a0c] hover:bg-[#191920] border border-white/[0.08] text-zinc-300 text-[12px] cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
              Yeniden Tara
            </button>
            {fixableCount > 0 && (
              <button
                onClick={() => handleFix('all')}
                disabled={fixingId !== ''}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FF4D2E] hover:bg-[#ff6247] text-black font-semibold text-[12px] cursor-pointer transition"
              >
                <Wrench className="w-3.5 h-3.5" />
                {fixingId === 'all' ? 'Düzeltiliyor...' : `Tüm Eksikleri Düzelt (${fixableCount})`}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(health?.items ?? []).map((item) => {
            const isOk = item.status === 'ok';
            const isWarn = item.status === 'warn';
            return (
              <div
                key={item.id}
                className={`rounded-xl p-3.5 border flex items-start justify-between gap-3 ${
                  isOk
                    ? 'bg-[#0a0a0c] border-white/[0.06]'
                    : isWarn
                      ? 'bg-[#171211] border-[#FF4D2E]/30'
                      : 'bg-[#0a0a0c] border-white/[0.06]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isOk ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : isWarn ? (
                    <AlertTriangle className="w-4 h-4 text-[#FF4D2E] shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[12.5px] font-semibold text-zinc-100">{item.title}</span>
                      <span
                        className={`text-[10.5px] font-mono px-1.5 py-0.5 rounded ${
                          isOk
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : isWarn
                              ? 'bg-[#FF4D2E]/15 text-[#FF4D2E]'
                              : 'bg-white/[0.05] text-zinc-400'
                        }`}
                      >
                        {item.value}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">{item.detail}</p>
                  </div>
                </div>

                {item.fixable && (
                  <button
                    onClick={() => handleFix(item.id)}
                    disabled={fixingId !== ''}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#1d1d23] hover:bg-[#FF4D2E] hover:text-black border border-white/10 text-zinc-200 text-[11px] font-semibold transition cursor-pointer"
                  >
                    {fixingId === item.id ? '...' : 'Düzelt'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
