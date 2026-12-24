import {
  Bookmark,
  BookmarkCheck,
  CloudRain,
  Droplets,
  Leaf,
  RefreshCw,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { HourlyPoint, Insight, Units, WeatherForecast } from '../types/weather';
import { formatHourLabel, formatSpeed, formatTemp, getAqiMeta } from '../lib/units';
import { getWmoInfo } from '../lib/wmo';
import { WeatherIcon } from './WeatherIcon';

interface HeroWeatherProps {
  forecast: WeatherForecast;
  activeHour: HourlyPoint | null;
  units: Units;
  insights: Insight[];
  pinned: boolean;
  refreshing: boolean;
  onTogglePin: () => void;
  onRefresh: () => void;
  onResetHour: () => void;
}

export function HeroWeather({
  forecast,
  activeHour,
  units,
  insights,
  pinned,
  refreshing,
  onTogglePin,
  onRefresh,
  onResetHour,
}: HeroWeatherProps) {
  const isPreview = activeHour !== null;
  const displayTemp = isPreview ? activeHour.temperature : forecast.current.temperature;
  const displayFeels = isPreview
    ? activeHour.apparentTemperature
    : forecast.current.apparentTemperature;
  const displayCode = isPreview ? activeHour.weatherCode : forecast.current.weatherCode;
  const displayIsDay = isPreview ? activeHour.isDay : forecast.current.isDay;
  const displayHumidity = isPreview ? activeHour.humidity : forecast.current.humidity;
  const displayWind = isPreview ? activeHour.windSpeed : forecast.current.windSpeed;
  const displayRainChance = isPreview
    ? activeHour.precipitationProbability
    : (forecast.hourly[0]?.precipitationProbability ?? 0);

  const wmo = getWmoInfo(displayCode, displayIsDay);
  const today = forecast.daily[0];
  const aqiMeta = forecast.airQuality ? getAqiMeta(forecast.airQuality.usAqi) : null;

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-6 shadow-2xl shadow-slate-950/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {forecast.city.name}
            </h1>
            {isPreview && (
              <button
                type="button"
                onClick={onResetHour}
                className="rounded-full bg-sky-400/25 border border-sky-300/40 px-2.5 py-0.5 text-[11px] font-medium text-sky-100 hover:bg-sky-400/35 cursor-pointer"
              >
                Preview: {formatHourLabel(activeHour.time)} · Reset
              </button>
            )}
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-white/65">
            {[forecast.city.region, forecast.city.country].filter(Boolean).join(', ') ||
              `${forecast.city.lat.toFixed(2)}°, ${forecast.city.lon.toFixed(2)}°`}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePin}
            aria-label={pinned ? 'Unpin city' : 'Pin city'}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              pinned
                ? 'bg-sky-400/25 text-sky-100 border border-sky-300/35'
                : 'glass-chip text-white/80 hover:text-white'
            }`}
          >
            {pinned ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
            <span>{pinned ? 'Pinned' : 'Pin'}</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh weather"
            title="Refresh forecast"
            className="glass-chip rounded-xl p-1.5 text-white/80 hover:text-white cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-sky-300' : ''}`} />
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl bg-white/10 border border-white/15 shadow-inner">
            <WeatherIcon name={wmo.icon} className="h-10 w-10 sm:h-12 sm:w-12" />
          </div>
          <div>
            <div className="text-5xl sm:text-6xl font-bold leading-none tracking-tight tabular-nums">
              {formatTemp(displayTemp, units.temperature)}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm text-white/80">
              <span className="font-medium text-white">{wmo.label}</span>
              {today && (
                <span className="text-white/60 tabular-nums">
                  H {formatTemp(today.tempMax, units.temperature)} · L{' '}
                  {formatTemp(today.tempMin, units.temperature)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5">
          <div className="rounded-2xl bg-white/6 border border-white/10 px-3 py-2 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] uppercase tracking-wider text-white/55">
              <Thermometer className="h-3 w-3 text-amber-300" />
              Feels
            </div>
            <div className="mt-0.5 text-sm sm:text-base font-semibold tabular-nums">
              {formatTemp(displayFeels, units.temperature)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/6 border border-white/10 px-3 py-2 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] uppercase tracking-wider text-white/55">
              <CloudRain className="h-3 w-3 text-sky-300" />
              Rain
            </div>
            <div className="mt-0.5 text-sm sm:text-base font-semibold text-sky-200 tabular-nums">
              {Math.round(displayRainChance)}%
            </div>
          </div>
          <div className="rounded-2xl bg-white/6 border border-white/10 px-3 py-2 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] uppercase tracking-wider text-white/55">
              <Droplets className="h-3 w-3 text-sky-300" />
              Humidity
            </div>
            <div className="mt-0.5 text-sm sm:text-base font-semibold tabular-nums">
              {Math.round(displayHumidity)}%
            </div>
          </div>
          <div className="rounded-2xl bg-white/6 border border-white/10 px-3 py-2 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] uppercase tracking-wider text-white/55">
              <Wind className="h-3 w-3 text-cyan-200" />
              Wind
            </div>
            <div className="mt-0.5 text-sm sm:text-base font-semibold tabular-nums">
              {formatSpeed(displayWind, units.speed)}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/6 border border-white/10 px-3 py-2 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-[10px] uppercase tracking-wider text-white/55">
              <Leaf className="h-3 w-3 text-emerald-300" />
              AQI
            </div>
            <div
              className={`mt-0.5 text-sm sm:text-base font-semibold tabular-nums ${
                aqiMeta ? aqiMeta.color : 'text-white/60'
              }`}
            >
              {forecast.airQuality ? Math.round(forecast.airQuality.usAqi) : '--'}
              {aqiMeta && (
                <span className="ml-1 text-[10px] font-medium opacity-80">{aqiMeta.label}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {insights.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {insights.map((insight) => {
            const toneClass =
              insight.tone === 'good'
                ? 'bg-emerald-400/15 border-emerald-300/25 text-emerald-100'
                : insight.tone === 'warn'
                  ? 'bg-amber-400/15 border-amber-300/25 text-amber-100'
                  : 'bg-sky-400/15 border-sky-300/25 text-sky-100';
            return (
              <div
                key={insight.id}
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] sm:text-xs ${toneClass}`}
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span className="font-semibold">{insight.label}:</span>
                <span className="opacity-85">{insight.detail}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
