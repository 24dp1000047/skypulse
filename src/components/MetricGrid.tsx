import {
  Compass,
  Droplets,
  Eye,
  Gauge,
  Leaf,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import type { Units, WeatherForecast } from '../types/weather';
import {
  formatPressure,
  formatShortClock,
  formatSpeed,
  formatTemp,
  formatVisibility,
  getAqiMeta,
  getCompassLabel,
  getUvMeta,
} from '../lib/units';

interface MetricGridProps {
  forecast: WeatherForecast;
  units: Units;
}

function getSolarProgress(currentIso: string, sunriseIso?: string, sunsetIso?: string): number {
  if (!sunriseIso || !sunsetIso) return 0.5;
  const parseMinutes = (iso: string) => {
    const part = iso.split('T')[1];
    if (!part) return 0;
    const [h, m] = part.split(':').map(Number);
    return h * 60 + m;
  };
  const now = parseMinutes(currentIso);
  const sr = parseMinutes(sunriseIso);
  const ss = parseMinutes(sunsetIso);
  if (ss <= sr) return 0.5;
  return Math.max(0, Math.min(1, (now - sr) / (ss - sr)));
}

export function MetricGrid({ forecast, units }: MetricGridProps) {
  const { current, airQuality, daily } = forecast;
  const today = daily[0];
  const uvMeta = getUvMeta(current.uvIndex);
  const aqiMeta = airQuality ? getAqiMeta(airQuality.usAqi) : null;
  const solarProgress = getSolarProgress(current.time, today?.sunrise, today?.sunset);

  // Arc math for solar position
  const arcX = 20 + solarProgress * 160;
  const arcY = 78 - Math.sin(solarProgress * Math.PI) * 58;

  // AQI ring math
  const aqiPct = airQuality ? Math.min(1, Math.max(0.05, airQuality.usAqi / 250)) : 0;
  const circumference = 2 * Math.PI * 26;
  const dashOffset = circumference * (1 - aqiPct);

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
      {/* Wind Compass */}
      <div className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-white/55">
            <Compass className="h-3.5 w-3.5 text-cyan-200" />
            Wind
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {formatSpeed(current.windSpeed, units.speed)}
          </div>
          <div className="mt-1 text-xs text-white/65">
            Gusts {formatSpeed(current.windGusts, units.speed)} ·{' '}
            {getCompassLabel(current.windDirection)} ({Math.round(current.windDirection)}°)
          </div>
        </div>
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5">
          <span className="absolute top-1 text-[9px] font-semibold text-white/50">N</span>
          <span className="absolute bottom-1 text-[9px] font-semibold text-white/50">S</span>
          <span className="absolute left-1.5 text-[9px] font-semibold text-white/50">W</span>
          <span className="absolute right-1.5 text-[9px] font-semibold text-white/50">E</span>
          <div
            className="flex h-12 w-1.5 flex-col items-center transition-transform duration-500"
            style={{ transform: `rotate(${current.windDirection}deg)` }}
          >
            <div className="h-0 w-0 border-x-[5px] border-b-[10px] border-x-transparent border-b-sky-300" />
            <div className="h-4 w-0.5 bg-sky-300/80" />
            <div className="h-3 w-0.5 bg-white/30" />
          </div>
        </div>
      </div>

      {/* Air Quality Gauge */}
      <div className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-white/55">
            <Leaf className="h-3.5 w-3.5 text-emerald-300" />
            Air Quality
          </div>
          {airQuality && aqiMeta ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums">{Math.round(airQuality.usAqi)}</span>
                <span className={`text-xs font-semibold ${aqiMeta.color}`}>{aqiMeta.label}</span>
              </div>
              <div className="mt-1 text-xs text-white/65 tabular-nums">
                PM2.5: {airQuality.pm25.toFixed(1)} · PM10: {airQuality.pm10.toFixed(1)}
              </div>
            </>
          ) : (
            <div className="mt-2 text-sm text-white/60">Unavailable for this location</div>
          )}
        </div>
        {airQuality && aqiMeta && (
          <svg viewBox="0 0 64 64" className="h-18 w-18 shrink-0 -rotate-90">
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="6"
            />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke={aqiMeta.stroke}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
        )}
      </div>

      {/* Solar Arc */}
      <div className="glass-panel rounded-2xl p-4 sm:col-span-2 lg:col-span-1">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-white/55">
          <span className="flex items-center gap-1.5">
            <Sun className="h-3.5 w-3.5 text-amber-300" />
            Solar Arc
          </span>
          <span className={`normal-case font-semibold ${uvMeta.color}`}>
            UV {Math.round(current.uvIndex)} · {uvMeta.label}
          </span>
        </div>
        <svg viewBox="0 0 200 90" className="mt-1 h-20 w-full overflow-visible">
          <path
            d="M 20 78 Q 100 -38 180 78"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          <line x1="12" x2="188" y1="78" y2="78" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          <circle cx={arcX} cy={arcY} r="7" fill="#fde047" />
          <circle cx={arcX} cy={arcY} r="12" fill="#fde047" fillOpacity="0.22" />
        </svg>
        <div className="flex items-center justify-between text-xs text-white/75 tabular-nums">
          <span className="flex items-center gap-1">
            <Sunrise className="h-3.5 w-3.5 text-amber-200" />
            {today ? formatShortClock(today.sunrise) : '--'}
          </span>
          <span className="flex items-center gap-1">
            <Sunset className="h-3.5 w-3.5 text-orange-300" />
            {today ? formatShortClock(today.sunset) : '--'}
          </span>
        </div>
      </div>

      {/* Humidity & Dew Point */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-white/55">
          <Droplets className="h-3.5 w-3.5 text-sky-300" />
          Humidity & Dew Point
        </div>
        <div className="mt-2 text-2xl font-bold tabular-nums">{Math.round(current.humidity)}%</div>
        <div className="mt-1 text-xs text-white/65 tabular-nums">
          Dew point {formatTemp(current.dewPoint, units.temperature)} · Cloud cover{' '}
          {Math.round(current.cloudCover)}%
        </div>
      </div>

      {/* Pressure */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-white/55">
          <Gauge className="h-3.5 w-3.5 text-indigo-300" />
          Pressure
        </div>
        <div className="mt-2 text-2xl font-bold tabular-nums">
          {formatPressure(current.pressure, units.pressure)}
        </div>
        <div className="mt-1 text-xs text-white/65">
          {current.pressure >= 1020
            ? 'High pressure — stable skies'
            : current.pressure <= 1005
              ? 'Low pressure — unsettled weather'
              : 'Normal sea-level pressure'}
        </div>
      </div>

      {/* Visibility */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-white/55">
          <Eye className="h-3.5 w-3.5 text-emerald-200" />
          Visibility
        </div>
        <div className="mt-2 text-2xl font-bold tabular-nums">
          {formatVisibility(current.visibility, units.speed)}
        </div>
        <div className="mt-1 text-xs text-white/65">
          {current.visibility >= 10000
            ? 'Crystal clear visibility'
            : current.visibility >= 5000
              ? 'Good visibility'
              : 'Reduced visibility — fog or rain'}
        </div>
      </div>
    </section>
  );
}
