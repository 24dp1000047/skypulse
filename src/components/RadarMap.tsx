import { useState } from 'react';
import { Layers, Radar } from 'lucide-react';
import type { City } from '../types/weather';

type WindyOverlay = 'wind' | 'rain' | 'clouds' | 'temp' | 'pressure';

const WINDY_TABS: Array<{ id: WindyOverlay; label: string }> = [
  { id: 'wind', label: 'Wind' },
  { id: 'rain', label: 'Rain' },
  { id: 'clouds', label: 'Clouds' },
  { id: 'temp', label: 'Temp' },
  { id: 'pressure', label: 'Pressure' },
];

interface RadarMapProps {
  city: City;
}

export default function RadarMap({ city }: RadarMapProps) {
  const [windyOverlay, setWindyOverlay] = useState<WindyOverlay>('wind');

  const windyUrl = `https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=5&overlay=${windyOverlay}&product=ecmwf&level=surface&lat=${city.lat.toFixed(3)}&lon=${city.lon.toFixed(3)}&detailLat=${city.lat.toFixed(3)}&detailLon=${city.lon.toFixed(3)}&marker=true`;

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <Radar className="h-4 w-4 text-sky-300" />
          Live Weather Map
        </h2>
        <span className="glass-chip rounded-xl px-2.5 py-1 text-xs font-medium text-sky-100">
          Live
        </span>
      </div>

      {/* Layer selector */}
      <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
        <Layers className="h-3.5 w-3.5 shrink-0 text-white/50 mr-0.5" />
        {WINDY_TABS.map((tab) => {
          const active = windyOverlay === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setWindyOverlay(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-sky-400/30 border border-sky-300/45 text-white'
                  : 'glass-chip text-white/75 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Pure animated Windy map */}
      <div className="relative mt-3 flex-1 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/60 min-h-[300px]">
        <iframe
          key={`${windyOverlay}-${city.lat.toFixed(2)}-${city.lon.toFixed(2)}`}
          title={`Live ${windyOverlay} weather map for ${city.name}`}
          src={windyUrl}
          className="h-72 sm:h-80 w-full border-0"
          loading="lazy"
        />
      </div>
    </section>
  );
}
