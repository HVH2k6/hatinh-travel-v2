import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, Sun, type LucideIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { getWeatherForecast } from '@/lib/weather';

type Condition = 'clear' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'showers' | 'storm';

// Mã thời tiết WMO của Open-Meteo → nhóm hiển thị
function toCondition(code: number): Condition {
  if (code === 0) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code <= 48) return 'fog';
  if (code <= 57) return 'drizzle';
  if (code <= 77) return 'rain';
  if (code <= 82) return 'showers';
  return 'storm';
}

const ICONS: Record<Condition, LucideIcon> = {
  clear: Sun,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  showers: CloudRain,
  storm: CloudLightning,
};

interface WeatherCardProps {
  // dark: đặt trên ảnh hero · light: thẻ trắng trong nội dung trang
  variant?: 'dark' | 'light';
  // Toạ độ riêng (vd. của địa điểm); mặc định là trung tâm Hà Tĩnh
  lat?: number;
  lng?: number;
  title?: string;
}

// Widget thời tiết dùng chung (trang chủ, chi tiết địa điểm, cẩm nang)
export async function WeatherCard({ variant = 'dark', lat, lng, title }: WeatherCardProps = {}) {
  const t = await getTranslations('homepage');
  const weather = await getWeatherForecast(lat, lng);
  const daily = weather?.daily;
  const dark = variant === 'dark';
  const heading = title ?? t('weather_title');

  const styles = dark
    ? { box: 'border-white/15 bg-white/10 text-white', muted: 'text-slate-200', faint: 'text-slate-300', icon: 'text-orange-200', line: 'border-white/15' }
    : { box: 'border-slate-200 bg-white text-slate-900', muted: 'text-slate-600', faint: 'text-slate-500', icon: 'text-orange-700', line: 'border-slate-100' };

  if (!daily?.time?.length) {
    return <aside className={`rounded-xl border p-5 text-sm ${styles.box} ${styles.muted}`}>{t('weather_unavailable')}</aside>;
  }

  const condition = toCondition(daily.weathercode[0]);
  const Icon = ICONS[condition];
  const nextDays = [t('weather_tomorrow'), t('weather_day_after'), t('weather_in_3_days')]
    .map((label, i) => ({ label, max: daily.temperature_2m_max[i + 1] }))
    .filter((day) => typeof day.max === 'number');

  return (
    <aside aria-label={heading} className={`flex flex-col gap-4 rounded-xl border p-5 ${styles.box}`}>
      <div className="flex items-center justify-between">
        <span className={`text-sm font-medium ${styles.muted}`}>{heading}</span>
        <Icon className={`size-7 ${styles.icon}`} aria-hidden="true" />
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-4xl font-bold leading-none">{Math.round(daily.temperature_2m_max[0])}°</span>
        <span className={`text-sm ${styles.faint}`}>/ {Math.round(daily.temperature_2m_min[0])}°C</span>
      </div>
      <div className={`text-sm ${styles.muted}`}>
        {t(`weather.${condition}`)} · {t('weather_rain', { mm: daily.precipitation_sum[0] ?? 0 })}
      </div>
      {nextDays.length > 0 && (
        <div className={`grid grid-cols-3 gap-2 border-t pt-4 text-sm ${styles.line}`}>
          {nextDays.map((day) => (
            <div key={day.label} className="flex flex-col gap-0.5">
              <span className={`text-xs ${styles.faint}`}>{day.label}</span>
              <span className="font-semibold">{Math.round(day.max)}°</span>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
