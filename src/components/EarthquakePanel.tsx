import { useEffect, useState } from 'react';
import { Activity, ExternalLink, Loader2, MapPin, ShieldCheck } from 'lucide-react';
import type { City, EarthquakeEvent } from '../types/weather';
import { fetchRecentEarthquakes } from '../lib/api';

interface EarthquakePanelProps {
  city: City;
}

const RADIUS_OPTIONS = [250, 500, 1000] as const;

function formatRelativeTime(timestampMs: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - timestampMs) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function getMagnitudeStyle(mag: number): string {
  if (mag >= 5.5) return 'bg-rose-500/25 border-rose-300/45 text-rose-200';
  if (mag >= 4.0) return 'bg-amber-500/25 border-amber-300/45 text-amber-200';
  return 'bg-emerald-500/20 border-emerald-300/35 text-emerald-200';
}

export function EarthquakePanel({ city }: EarthquakePanelProps) {
  const [radiusKm, setRadiusKm] = useState<number>(500);
  const [events, setEvents] = useState<EarthquakeEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchRecentEarthquakes(city.lat, city.lon, radiusKm, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setEvents(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Unable to load recent seismic activity.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [city.lat, city.lon, radiusKm]);

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-400/18 border border-amber-300/30">
            <Activity className="h-4.5 w-4.5 text-amber-300" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Recent Earthquakes</h2>
            <p className="text-xs text-white/60">
              USGS live seismic monitor · last 30 days near {city.name}
            </p>
          </div>
        </div>

        <div className="glass-chip flex items-center rounded-xl p-0.5 text-[11px] font-medium">
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadiusKm(r)}
              className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                radiusKm === r ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              {r} km
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3.5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-white/5 border border-white/10 py-6 text-xs text-white/65">
            <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
            Checking USGS seismic sensors within {radiusKm} km…
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-300/25 px-4 py-3 text-xs text-rose-100">
            {error}
          </div>
        ) : events.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-300/25 px-4 py-3.5 text-xs text-emerald-100">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>
              Calm ground — no earthquakes recorded within {radiusKm} km of {city.name} in the last
              30 days.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {events.map((ev) => (
              <a
                key={ev.id}
                href={ev.url}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3 hover:bg-white/10 hover:border-white/20 transition-colors"
              >
                <div
                  className={`flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-center tabular-nums ${getMagnitudeStyle(ev.magnitude)}`}
                >
                  <span className="text-[9px] font-semibold uppercase leading-none opacity-80">
                    Mag
                  </span>
                  <span className="text-sm font-bold leading-tight">
                    {ev.magnitude.toFixed(1)}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white">
                      {ev.place}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-white/40 group-hover:text-sky-300 transition-colors" />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-white/60 tabular-nums">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-sky-300" />
                      {ev.distanceKm} km away
                    </span>
                    <span>Depth {ev.depthKm.toFixed(0)} km</span>
                    <span>{formatRelativeTime(ev.time)}</span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
