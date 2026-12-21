import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Download, Upload, MonitorUp, Bell, Power } from 'lucide-react';
import { AppConfig, AutoProfileRule, K617ProfileItem, Profile } from '../types';
import { K617_EFFECTS } from '../k617Constants';
import { HwSwitch } from './ui';

interface Props {
  config: AppConfig;
  foregroundExe: string;
  onUpdateConfig: (updater: (prev: AppConfig) => AppConfig) => void;
  onImportConfig: (imported: Partial<AppConfig>) => void;
  onTestOsd: () => void;
}

export const AutomationTab: React.FC<Props> = ({
  config,
  foregroundExe,
  onUpdateConfig,
  onImportConfig,
  onTestOsd,
}) => {
  const [k617Profiles, setK617Profiles] = useState<K617ProfileItem[]>([]);
  const [autostart, setAutostart] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    window.shooter3?.listK617Profiles().then((l) => l && setK617Profiles(l));
    window.shooter3?.getAutostart().then((v) => setAutostart(Boolean(v)));
  }, []);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3200);
  };

  const toggleAutostart = async (en: boolean) => {
    const ok = await window.shooter3?.setAutostart(en);
    if (ok) {
      setAutostart(en);
      flash(en ? 'Windows başlangıcında tepside sessiz başlama açıldı' : 'Otomatik başlatma kapatıldı');
    }
  };

  const handleExport = async () => {
    const res = await window.shooter3?.exportBackup(config);
    if (res?.ok) flash(`Yedek kaydedildi: ${res.path}`);
  };

  const handleImport = async () => {
    const res = await window.shooter3?.importBackup();
    if (res?.ok && res.config) {
      onImportConfig(res.config);
      window.shooter3?.listK617Profiles().then((l) => l && setK617Profiles(l));
      flash('Yedek ve tüm K617 profilleri başarıyla geri yüklendi');
    }
  };

  const handleCreateShortcut = async () => {
    const res = await window.shooter3?.createShortcut();
    if (res?.ok) flash(`Masaüstü kısayolu oluşturuldu: ${res.path}`);
  };

  const addRule = () => {
    const rule: AutoProfileRule = {
      id: `rule_${Date.now()}`,
      enabled: true,
      exe: foregroundExe && !foregroundExe.toLowerCase().includes('electron') ? foregroundExe : 'oyun.exe',
      label: 'Yeni Oyun Kuralı',
      gamepadProfileId: config.profiles[0]?.id ?? '',
      k617ProfileId: '',
      k617Mode: -1,
    };
    onUpdateConfig((prev) => ({
      ...prev,
      autoProfileRules: [...prev.autoProfileRules, rule],
    }));
  };

  const updateRule = (id: string, patch: Partial<AutoProfileRule>) => {
    onUpdateConfig((prev) => ({
      ...prev,
      autoProfileRules: prev.autoProfileRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const deleteRule = (id: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      autoProfileRules: prev.autoProfileRules.filter((r) => r.id !== id),
    }));
  };

  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="hw-label block">OTOMASYON · OSD · YEDEKLEME</span>
          <h2 className="text-lg font-semibold tracking-tight text-white mt-0.5">Otomasyon & Sistem</h2>
        </div>
        {statusMsg && (
          <span className="text-[12px] px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
            {statusMsg}
          </span>
        )}
      </div>

      {/* System Controls Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* OSD & Autostart */}
        <div className="hw-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="hw-label">OYUN İÇİ MINI OSD</span>
            <button
              onClick={onTestOsd}
              className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 cursor-pointer"
            >
              <Bell className="w-3 h-3" />
              Test Et
            </button>
          </div>
          <HwSwitch
            checked={config.osdEnabled}
            onChange={(v) => onUpdateConfig((p) => ({ ...p, osdEnabled: v }))}
            label="OSD Bildirimlerini Göster"
            sublabel="Profil, PC Modu ve Makro döngülerinde köşede şık bildirim"
          />
          <div className="pt-3 border-t border-white/[0.06]">
            <HwSwitch
              checked={autostart}
              onChange={toggleAutostart}
              label="Windows ile Sessiz Başlat"
              sublabel="PC açıldığında doğrudan sistem tepsisinde başlar"
            />
          </div>
        </div>

        {/* Backup Export/Import */}
        <div className="hw-panel rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <span className="hw-label block mb-1">TAM YEDEKLEME (JSON)</span>
            <p className="text-[12px] text-zinc-500 leading-relaxed">
              Tüm Shooter III profilleri, 10+ K617 RGB profili, makrolar ve oyun kurallarını tek dosyada dışa/içe aktar.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleExport}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              Dışa Aktar
            </button>
            <button
              onClick={handleImport}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.08] text-zinc-200 font-medium text-[12px] cursor-pointer transition"
            >
              <Upload className="w-3.5 h-3.5" />
              İçe Aktar
            </button>
          </div>
        </div>

        {/* One-click Desktop Shortcut */}
        <div className="hw-panel rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <span className="hw-label block mb-1">MASAÜSTÜ KISAYOLU</span>
            <p className="text-[12px] text-zinc-500 leading-relaxed">
              Terminal penceresi açılmadan doğrudan masaüstünden tek tıkla başlatmak için <b>Gear Studio.lnk</b> oluşturur.
            </p>
          </div>
          <button
            onClick={handleCreateShortcut}
            className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#FF4D2E] hover:bg-[#ff6247] text-black font-semibold text-[12px] cursor-pointer transition"
          >
            <MonitorUp className="w-4 h-4" />
            Masaüstüne Kısayol Oluştur
          </button>
        </div>
      </div>

      {/* Auto-Profile Game Switcher */}
      <div className="hw-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-4">
            <div>
              <span className="hw-label block">OTOMATİK OYUN PROFİLİ DEĞİŞTİRİCİ</span>
              <div className="text-[12px] text-zinc-400 mt-0.5">
                Şu an önde olan işlem:{' '}
                <span className="font-mono text-white bg-white/[0.06] px-1.5 py-0.5 rounded">
                  {foregroundExe || 'İzleniyor...'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-32">
              <HwSwitch
                checked={config.autoProfileEnabled}
                onChange={(v) => onUpdateConfig((p) => ({ ...p, autoProfileEnabled: v }))}
                label={config.autoProfileEnabled ? 'Aktif' : 'Kapalı'}
              />
            </div>
            <button
              onClick={addRule}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold text-[12px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Kural Ekle
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {config.autoProfileRules.map((rule) => (
            <div
              key={rule.id}
              className="grid grid-cols-12 gap-2.5 items-center hw-well rounded-lg p-3"
            >
              <div className="col-span-12 sm:col-span-3">
                <span className="hw-label block mb-1">İŞLEM (.EXE)</span>
                <input
                  type="text"
                  value={rule.exe}
                  onChange={(e) => updateRule(rule.id, { exe: e.target.value })}
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-[12px] font-mono text-white"
                />
              </div>

              <div className="col-span-6 sm:col-span-3">
                <span className="hw-label block mb-1">SHOOTER III PROFİLİ</span>
                <select
                  value={rule.gamepadProfileId}
                  onChange={(e) => updateRule(rule.id, { gamepadProfileId: e.target.value })}
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-zinc-100"
                >
                  <option value="">Değiştirme</option>
                  {config.profiles.map((p: Profile) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-6 sm:col-span-3">
                <span className="hw-label block mb-1">K617 PROFİLİ</span>
                <select
                  value={rule.k617ProfileId}
                  onChange={(e) => updateRule(rule.id, { k617ProfileId: e.target.value, k617Mode: -1 })}
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-zinc-100"
                >
                  <option value="">(Efekt Kullan)</option>
                  {k617Profiles.map((kp) => (
                    <option key={kp.id} value={kp.id}>
                      {kp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-8 sm:col-span-2">
                <span className="hw-label block mb-1">VEYA EFEKT</span>
                <select
                  value={rule.k617Mode}
                  onChange={(e) => updateRule(rule.id, { k617Mode: Number(e.target.value), k617ProfileId: '' })}
                  className="w-full bg-[#16161a] border border-white/[0.08] rounded-md px-2 py-1.5 text-[12px] text-zinc-100"
                >
                  <option value={-1}>Profil / Değiştirme</option>
                  {K617_EFFECTS.map((ef) => (
                    <option key={ef.id} value={ef.id}>
                      {ef.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-4 sm:col-span-1 flex items-center justify-end gap-2 pt-3">
                <button
                  onClick={() => updateRule(rule.id, { enabled: !rule.enabled })}
                  title={rule.enabled ? 'Pasifleştir' : 'Aktifleştir'}
                  className={`p-1.5 rounded-md border cursor-pointer transition ${
                    rule.enabled
                      ? 'bg-[#FF4D2E]/20 border-[#FF4D2E] text-[#FF4D2E]'
                      : 'bg-[#16161a] border-white/[0.08] text-zinc-600'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => deleteRule(rule.id)}
                  className="p-1 text-zinc-600 hover:text-[#FF4D2E] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
