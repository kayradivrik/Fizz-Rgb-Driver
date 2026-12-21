import React from 'react';
import { ExternalLink, Power } from 'lucide-react';
import { DesktopSettings } from '../types';
import { QUICK_LAUNCH_PRESETS } from '../constants';
import { HwSlider, HwSwitch } from './ui';

interface Props {
  desktop: DesktopSettings;
  onChange: (next: DesktopSettings) => void;
  onOpenQuickLaunch: (target: string) => void;
}

const DESKTOP_MAP = [
  { btn: 'Sol Stick', action: 'Fare İmleci (İvmeli)' },
  { btn: 'Sağ Stick', action: 'Dikey & Yatay Kaydırma' },
  { btn: 'LT', action: 'Hassas Yavaşlatma (%35)' },
  { btn: 'RT', action: 'Hızlandırma (2.4x)' },
  { btn: 'A', action: 'Sol Tık (Sürükle-Bırak)' },
  { btn: 'B', action: 'Sağ Tık' },
  { btn: 'X', action: 'Orta Tık' },
  { btn: 'Y', action: 'Oynat / Duraklat' },
  { btn: 'LB / RB', action: 'Tarayıcı Geri / İleri' },
  { btn: 'D-Pad ↑ / ↓', action: 'Sistem Sesi Aç / Kıs' },
  { btn: 'D-Pad ← / →', action: 'Önceki / Sonraki Parça' },
  { btn: 'L3 / R3', action: 'Sessize Al / Win+Tab' },
];

export const DesktopTab: React.FC<Props> = ({ desktop, onChange, onOpenQuickLaunch }) => {
  const update = (patch: Partial<DesktopSettings>) => onChange({ ...desktop, ...patch });

  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="hw-label block">MASAÜSTÜ & MEDYA</span>
          <h2 className="text-lg font-semibold tracking-tight text-white mt-0.5">PC Kontrol Modu</h2>
        </div>
        <button
          onClick={() => update({ enabled: !desktop.enabled })}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-[12px] transition cursor-pointer ${
            desktop.enabled
              ? 'bg-[#FF4D2E] hover:bg-[#ff6247] text-black'
              : 'bg-white hover:bg-zinc-200 text-black'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          {desktop.enabled ? 'PC Kontrolünü Kapat' : 'PC Kontrolünü Etkinleştir'}
        </button>
      </div>

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 lg:col-span-5 space-y-5">
          <div className="hw-panel rounded-xl p-5 space-y-5">
            <span className="hw-label block">İMLEÇ & KAYDIRMA HASSASİYETİ</span>

            <HwSlider
              label="İmleç Hızı"
              valueText={`${Math.round(desktop.cursorSpeed)} px/sn`}
              min={300}
              max={2200}
              step={25}
              value={desktop.cursorSpeed}
              onChange={(v) => update({ cursorSpeed: v })}
            />
            <HwSlider
              label="Kaydırma Hızı"
              valueText={desktop.scrollSpeed.toFixed(0)}
              min={5}
              max={45}
              value={desktop.scrollSpeed}
              color="#E4E4E7"
              onChange={(v) => update({ scrollSpeed: v })}
            />
            <HwSlider
              label="İvme Eğrisi"
              valueText={desktop.accel.toFixed(1)}
              min={10}
              max={30}
              value={Math.round(desktop.accel * 10)}
              color="#E4E4E7"
              onChange={(v) => update({ accel: v / 10 })}
            />

            <div className="pt-4 border-t border-white/[0.06]">
              <HwSwitch
                checked={desktop.comboToggle}
                onChange={(v) => update({ comboToggle: v })}
                label="BACK + START Kısayolu"
                sublabel="0.5 sn basılı tutarak titreşimli onay ile aç/kapat"
              />
            </div>
          </div>

          <div className="hw-panel rounded-xl p-5 space-y-3">
            <span className="hw-label block">HIZLI BAŞLAT</span>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_LAUNCH_PRESETS.map((item) => (
                <button
                  key={item.label}
                  onClick={() => onOpenQuickLaunch(item.target)}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0b0b0d] hover:bg-[#1e1e24] border border-white/[0.06] text-[12px] text-zinc-300 hover:text-white transition cursor-pointer"
                >
                  <span className="truncate">{item.label}</span>
                  <ExternalLink className="w-3 h-3 text-zinc-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-7 hw-panel rounded-xl p-5 flex flex-col justify-between">
          <div>
            <span className="hw-label block mb-4">KONTROLCÜ TUŞ HARİTASI</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DESKTOP_MAP.map((item) => (
                <div
                  key={item.btn}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#0b0b0d] border border-white/[0.05]"
                >
                  <span className="text-[12px] font-mono font-medium text-white shrink-0">{item.btn}</span>
                  <span className="text-[11px] text-zinc-400 text-right">{item.action}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/[0.06] text-[11px] text-zinc-500">
            Pencere kapatıldığında uygulama sistem tepsisinde (System Tray) çalışmaya devam eder.
          </div>
        </div>
      </div>
    </div>
  );
};
