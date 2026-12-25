import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Activity, ExternalLink, Loader2, MapPin, RefreshCw, ShieldCheck } from 'lucide-react';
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
  const [mapStyle, setMapStyle] = useState<'street' | 'satellite'>('street');
  const [events, setEvents] = useState<EarthquakeEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<number | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.LayerGroup | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const loadQuakes = (force = false, signal?: AbortSignal) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setError(null);

    fetchRecentEarthquakes(city.lat, city.lon, radiusKm, signal, force)
      .then((data) => {
        if (!signal?.aborted) {
          setEvents(data);
          setLastChecked(Date.now());
        }
      })
      .catch(() => {
        if (!signal?.aborted) {
          setError('Unable to load recent seismic activity.');
        }
      })
      .finally(() => {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      });
  };

  useEffect(() => {
    const controller = new AbortController();
    loadQuakes(false, controller.signal);

    // Auto-refresh live earthquakes every 2 minutes while tab is active
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        loadQuakes(true, controller.signal);
      }
    }, 2 * 60 * 1000);

    const onVisible = () => {
      if (!document.hidden) {
        loadQuakes(true, controller.signal);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.lat, city.lon, radiusKm]);

  // Initialize Leaflet seismic map once
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [city.lat, city.lon],
      zoom: 8,
      zoomControl: true,
      attributionControl: true,
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between detailed OpenStreetMap Street and Esri Satellite+Labels
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }

    const base = L.layerGroup();
    if (mapStyle === 'satellite') {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; USGS',
          maxZoom: 18,
        },
      ).addTo(base);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          opacity: 0.95,
        },
      ).addTo(base);
    } else {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &mdash; USGS',
        maxZoom: 19,
      }).addTo(base);
    }

    base.addTo(map);
    base.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) layer.bringToBack();
    });
    baseLayerRef.current = base;
  }, [mapStyle]);

  // Draw active city pin, search radius circle, and earthquake epicenter pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (layerGroupRef.current) {
      map.removeLayer(layerGroupRef.current);
      layerGroupRef.current = null;
    }

    const group = L.layerGroup();

    // Subtle radius ring around selected city
    L.circle([city.lat, city.lon], {
      radius: radiusKm * 1000,
      color: 'rgba(56, 189, 248, 0.35)',
      weight: 1.2,
      dashArray: '4 6',
      fillColor: 'rgba(56, 189, 248, 0.04)',
      fillOpacity: 1,
    }).addTo(group);

    // Selected city marker
    L.circleMarker([city.lat, city.lon], {
      radius: 6.5,
      color: '#ffffff',
      weight: 2,
      fillColor: '#38bdf8',
      fillOpacity: 1,
    })
      .bindPopup(`<div style="font-size:12px;color:#0f172a;"><strong>${city.name}</strong><br/>Selected location</div>`)
      .addTo(group);

    // Earthquake epicenter markers
    for (const q of events) {
      const color = q.magnitude >= 5.5 ? '#fb7185' : q.magnitude >= 4.0 ? '#fbbf24' : '#34d399';
      const radius = Math.max(7, Math.min(20, q.magnitude * 3.1));
      L.circleMarker([q.lat, q.lon], {
        radius,
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.42,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;color:#0f172a;">
            <strong>M${q.magnitude.toFixed(1)}</strong> — ${q.place}<br/>
            ${q.distanceKm} km away · Depth ${Math.round(q.depthKm)} km · ${formatRelativeTime(q.time)}<br/>
            <a href="${q.url}" target="_blank" rel="noreferrer" style="color:#0284c7;font-weight:600;">Official USGS Report →</a>
          </div>`,
        )
        .addTo(group);
    }

    group.addTo(map);
    layerGroupRef.current = group;

    const zoom = radiusKm <= 250 ? 8 : radiusKm <= 500 ? 7 : 6;
    map.setView([city.lat, city.lon], zoom);
  }, [city.lat, city.lon, city.name, radiusKm, events]);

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
              USGS + EMSC live dual-feed · last 30 days near {city.name}
              {lastChecked
                ? ` · updated ${new Date(lastChecked).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-chip flex items-center rounded-xl p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setMapStyle('street')}
              className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                mapStyle === 'street' ? 'bg-sky-400/30 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              Street
            </button>
            <button
              type="button"
              onClick={() => setMapStyle('satellite')}
              className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                mapStyle === 'satellite' ? 'bg-sky-400/30 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              Satellite
            </button>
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

          <button
            type="button"
            onClick={() => loadQuakes(true)}
            aria-label="Refresh earthquakes"
            title="Refresh live seismic data"
            className="glass-chip rounded-xl p-1.5 text-white/80 hover:text-white cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-sky-300' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dedicated interactive earthquake epicenter map */}
      <div className="relative mt-3.5 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/60">
        <div ref={mapContainerRef} className="h-72 sm:h-80 w-full z-10" />
        <div className="pointer-events-none absolute bottom-2 left-2 z-20 flex items-center gap-2 rounded-xl bg-slate-950/80 border border-white/10 px-2.5 py-1 text-[10px] text-white/80 backdrop-blur-sm">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            You
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            &lt;4.0
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            4.0–5.4
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            5.5+
          </span>
        </div>
      </div>

      <div className="mt-3.5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-white/5 border border-white/10 py-5 text-xs text-white/65">
            <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
            Checking USGS seismic sensors within {radiusKm} km…
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-300/25 px-4 py-3 text-xs text-rose-100">
            {error}
          </div>
        ) : events.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-300/25 px-4 py-3 text-xs text-emerald-100">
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
                    <span className="truncate text-xs font-semibold text-white">{ev.place}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-white/40 group-hover:text-sky-300 transition-colors" />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-white/60 tabular-nums">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-sky-300" />
                      {ev.distanceKm} km away
                    </span>
                    <span>Depth {ev.depthKm.toFixed(0)} km</span>
                    <span>{formatRelativeTime(ev.time)}</span>
                    {ev.source && (
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-sky-200">
                        {ev.source}
                      </span>
                    )}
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
