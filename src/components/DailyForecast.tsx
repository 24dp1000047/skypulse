import { useState } from 'react';
import { ChevronDown, CloudRain, Sun, Wind } from 'lucide-react';
import type { DailyPoint, Units } from '../types/weather';
import { formatDayLabel, formatSpeed, formatTemp, formatShortClock } from '../lib/units';
import { getWmoInfo } from '../lib/wmo';
import { WeatherIcon } from './WeatherIcon';

interface DailyForecastProps {
  daily: DailyPoint[];
  units: Units;
}

export function DailyForecast({ daily, units }: DailyForecastProps) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);

  if (daily.length === 0) return null;

  const weekMin = Math.min(...daily.map((d) => d.tempMin));
  const weekMax = Math.max(...daily.map((d) => d.tempMax));
  const span = Math.max(1, weekMax - weekMin);

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">7-Day Forecast</h2>
        <span className="text-xs text-white/55">Tap a day for details</span>
      </div>

      <div className="mt-4 divide-y divide-white/10">
        {daily.map((day, idx) => {
          const isOpen = expandedIdx === idx;
          const info = getWmoInfo(day.weatherCode, true);
          const leftPct = ((day.tempMin - weekMin) / span) * 100;
          const widthPct = Math.max(6, ((day.tempMax - day.tempMin) / span) * 100);

          return (
            <div key={day.date} className="py-2.5 first:pt-0 last:pb-0">
              <button
                type="button"
                onClick={() => setExpandedIdx(isOpen ? null : idx)}
                className="flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition-colors hover:bg-white/6 cursor-pointer"
              >
                <span className="w-12 shrink-0 text-sm font-medium text-white">
                  {formatDayLabel(day.date, idx)}
                </span>

                <div className="flex w-16 shrink-0 items-center gap-1.5">
                  <WeatherIcon name={info.icon} className="h-5 w-5" />
                  {day.precipitationProbabilityMax >= 15 && (
                    <span className="text-[11px] font-medium text-sky-300 tabular-nums">
                      {day.precipitationProbabilityMax}%
                    </span>
                  )}
                </div>

                <div className="flex flex-1 items-center gap-2.5 min-w-0">
                  <span className="w-8 text-right text-xs text-white/60 tabular-nums">
                    {formatTemp(day.tempMin, units.temperature)}
                  </span>
                  <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="absolute inset-y-0 rounded-full bg-gradient-to-r from-sky-400 via-amber-300 to-orange-400"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="w-8 text-xs font-semibold text-white tabular-nums">
                    {formatTemp(day.tempMax, units.temperature)}
                  </span>
                </div>

                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-white/50 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl bg-white/5 border border-white/10 p-3 text-xs">
                  <div className="flex items-center gap-2 text-white/80">
                    <CloudRain className="h-4 w-4 text-sky-300 shrink-0" />
                    <div>
                      <div className="text-white/50">Rain</div>
                      <div className="font-semibold tabular-nums">
                        {day.precipitationProbabilityMax}% · {day.precipitationSum.toFixed(1)} mm
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-white/80">
                    <Wind className="h-4 w-4 text-cyan-200 shrink-0" />
                    <div>
                      <div className="text-white/50">Max wind</div>
                      <div className="font-semibold tabular-nums">
                        {formatSpeed(day.windSpeedMax, units.speed)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-white/80">
                    <Sun className="h-4 w-4 text-amber-300 shrink-0" />
                    <div>
                      <div className="text-white/50">UV peak</div>
                      <div className="font-semibold tabular-nums">{day.uvIndexMax.toFixed(1)}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-white/80">
                    <Sun className="h-4 w-4 text-orange-300 shrink-0" />
                    <div>
                      <div className="text-white/50">Daylight</div>
                      <div className="font-semibold tabular-nums">
                        {formatShortClock(day.sunrise)} – {formatShortClock(day.sunset)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
