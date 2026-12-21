import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Pagination, Mousewheel } from 'swiper/modules';
import { ArrowUpRight, Gamepad2, Keyboard, Mouse, Sparkles } from 'lucide-react';
import { ControllerState, K617RgbSettings, TabId } from '../types';
import { K617_EFFECTS } from '../k617Constants';

interface Props {
  state: ControllerState | null;
  k617Rgb: K617RgbSettings;
  activeProfileName: string;
  wpm: number;
  onNavigate: (tab: TabId) => void;
}

export const DeviceShowcaseSwiper: React.FC<Props> = ({
  state,
  k617Rgb,
  activeProfileName,
  wpm,
  onNavigate,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.device-slide-card', {
        y: 16,
        opacity: 0,
        duration: 0.48,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, wrapRef);
    return () => ctx.revert();
  }, []);

  const ctrlConnected = state?.connected ?? false;
  const kbdConnected = state?.kbd?.found ?? false;
  const mouseConnected = state?.mouse?.found ?? false;
  const kbdEffectName = K617_EFFECTS.find((e) => e.id === k617Rgb.mode)?.name ?? 'Özel';

  const cards = [
    {
      id: 'shooter3',
      tag: '2.4GHZ · HALL-EFFECT',
      title: 'Fantech Shooter III',
      subtitle: activeProfileName,
      online: ctrlConnected,
      metricLabel: 'POLLING',
      metricValue: `${Math.round(state?.polling.hz ?? 0)} Hz`,
      secondaryLabel: 'FİRMWARE',
      secondaryValue: state?.hw.found ? state.hw.fw : 'XInput',
      accent: '#FF4D2E',
      icon: Gamepad2,
      target: 'tuning' as TabId,
      cta: 'Ayarları Aç',
    },
    {
      id: 'k617',
      tag: '60% MEKANİK · 382B RGB',
      title: 'Redragon K617 Fizz',
      subtitle: kbdEffectName,
      online: kbdConnected,
      metricLabel: 'PARLAKLIK / HIZ',
      metricValue: `${k617Rgb.brightness}% · ${wpm} WPM`,
      secondaryLabel: 'FİRMWARE',
      secondaryValue: state?.kbd?.found ? state.kbd.fw : 'HID',
      accent: k617Rgb.primaryColor || '#FF4D2E',
      icon: Keyboard,
      target: 'k617_rgb' as TabId,
      cta: 'RGB Stüdyosu',
    },
    {
      id: 'viper',
      tag: 'RAW INPUT · 8000HZ HAZIR',
      title: state?.mouse?.product || 'Razer Viper V3 HyperSpeed',
      subtitle: `${state?.mouse?.clicks ?? 0} tıklama · ${(state?.mouse?.dblWarn ?? 0) === 0 ? 'Switch Temiz' : 'Uyarı'}`,
      online: mouseConnected,
      metricLabel: 'ZİRVE POLLING',
      metricValue: `${Math.round(state?.mouse?.peakHz ?? 0)} Hz`,
      secondaryLabel: 'EN İYİ',
      secondaryValue: state?.mouse?.minMs ? `${state.mouse.minMs.toFixed(2)} ms` : '—',
      accent: '#34D399',
      icon: Mouse,
      target: 'mouse' as TabId,
      cta: 'Fare Testi',
    },
    {
      id: 'sync',
      tag: 'OTOMASYON · WASAPI · OSD',
      title: 'Çapraz Cihaz Senkronu',
      subtitle: 'Otomatik Oyun Profili & Ses/Ambilight',
      online: true,
      metricLabel: 'MOTOR',
      metricValue: '1000 Hz · 35 FPS',
      secondaryLabel: 'DURUM',
      secondaryValue: 'Aktif',
      accent: '#A1A1AA',
      icon: Sparkles,
      target: 'automation' as TabId,
      cta: 'Otomasyonlar',
    },
  ];

  return (
    <div ref={wrapRef} className="w-full">
      <Swiper
        modules={[FreeMode, Pagination, Mousewheel]}
        spaceBetween={14}
        slidesPerView={1.25}
        freeMode={{ enabled: true, momentumRatio: 0.45 }}
        mousewheel={{ forceToAxis: true }}
        pagination={{ clickable: true }}
        breakpoints={{
          768: { slidesPerView: 2.2 },
          1100: { slidesPerView: 3.15 },
        }}
        className="studio-swiper"
      >
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <SwiperSlide key={c.id}>
              <div
                onClick={() => onNavigate(c.target)}
                className="device-slide-card group relative hw-panel rounded-2xl p-4 h-[146px] flex flex-col justify-between cursor-pointer overflow-hidden hover:-translate-y-0.5 transition-all duration-200"
              >
                {/* Top subtle hairline accent glow */}
                <div
                  className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full opacity-[0.12] group-hover:opacity-[0.22] blur-2xl transition-opacity duration-300"
                  style={{ backgroundColor: c.accent }}
                />

                <div className="flex items-start justify-between gap-2 relative z-10">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-zinc-200" />
                    </div>
                    <div className="min-w-0">
                      <span className="hw-label block truncate">{c.tag}</span>
                      <h3 className="text-[13.5px] font-semibold text-white tracking-tight truncate">
                        {c.title}
                      </h3>
                    </div>
                  </div>

                  <span
                    className={`w-2 h-2 rounded-full mt-1 shrink-0 ${
                      c.online ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]' : 'bg-zinc-700'
                    }`}
                  />
                </div>

                <div className="flex items-end justify-between gap-2 relative z-10 pt-2 border-t border-white/[0.05]">
                  <div className="min-w-0">
                    <span className="text-[10px] text-zinc-500 block truncate">{c.subtitle}</span>
                    <div className="text-[13px] font-mono tnum font-semibold text-zinc-100 mt-0.5">
                      {c.metricValue}
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 group-hover:text-white transition shrink-0">
                    {c.cta}
                    <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            </SwiperSlide>
          );
        })}
      </Swiper>
    </div>
  );
};
