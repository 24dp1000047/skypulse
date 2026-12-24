import { Clock, X } from 'lucide-react';
import type { City } from '../types/weather';

interface WatchlistStripProps {
  cities: City[];
  activeCity: City;
  onSelect: (city: City) => void;
  onRemove: (id: string) => void;
}

export function WatchlistStrip({ cities, activeCity, onSelect, onRemove }: WatchlistStripProps) {
  if (cities.length === 0) return null;

  return (
    <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
      <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-white/50 pr-0.5">
        <Clock className="h-3 w-3" />
        Recent
      </span>
      {cities.map((city) => {
        const isActive =
          city.id === activeCity.id ||
          (Math.abs(city.lat - activeCity.lat) < 0.02 && Math.abs(city.lon - activeCity.lon) < 0.02);
        return (
          <div
            key={city.id}
            className={`group flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
              isActive
                ? 'bg-white text-slate-950 shadow-lg shadow-sky-950/30'
                : 'glass-chip text-white/85 hover:text-white'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(city)}
              className="flex items-center gap-1.5 cursor-pointer"
            >
              <span>{city.name}</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(city.id);
              }}
              aria-label={`Remove ${city.name}`}
              className={`rounded-full p-0.5 transition-opacity cursor-pointer ${
                isActive
                  ? 'text-slate-500 hover:bg-slate-200 hover:text-slate-900'
                  : 'text-white/40 hover:bg-white/15 hover:text-white'
              }`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
