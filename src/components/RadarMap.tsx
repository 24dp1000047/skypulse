import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Activity, Crosshair, Globe, Layers, Map as MapIcon, Pause, Play, Radar } from 'lucide-react';
import type { City, EarthquakeEvent, RadarManifest } from '../types/weather';
import { fetchRadarManifest, reverseGeocode } from '../lib/api';

type MapEngine = 'windy' | 'interactive';
type WindyOverlay = 'wind' | 'rain' | 'clouds' | 'temp' | 'pressure';
type OverlayLayer = 'temp' | 'clouds' | 'rain' | 'wind' | 'pressure' | 'radar';

const OWM_API_KEY = (import.meta.env.VITE_OWM_API_KEY as string | undefined)?.trim();

const OWM_LAYER_META: Record<Exclude<OverlayLayer, 'radar'>, { label: string; owmId: string }> = {
  temp: { label: 'Temp', owmId: 'temp_new' },
  clouds: { label: 'Clouds', owmId: 'clouds_new' },
  rain: { label: 'Rain', owmId: 'precipitation_new' },
  wind: { label: 'Wind', owmId: 'wind_new' },
  pressure: { label: 'Pressure', owmId: 'pressure_new' },
};

const WINDY_TABS: Array<{ id: WindyOverlay; label: string }> = [
  { id: 'wind', label: 'Wind' },
  { id: 'rain', label: 'Rain' },
  { id: 'clouds', label: 'Clouds' },
  { id: 'temp', label: 'Temp' },
  { id: 'pressure', label: 'Pressure' },
];

interface RadarMapProps {
  city: City;
  earthquakes?: EarthquakeEvent[];
  onInspectLocation: (city: City) => void;
}

export default function RadarMap({ city, earthquakes = [], onInspectLocation }: RadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const overlayLayerRef = useRef<L.TileLayer | null>(null);
  const baseLayerRef = useRef<L.LayerGroup | null>(null);
  const quakeLayerRef = useRef<L.LayerGroup | null>(null);

  const [engine, setEngine] = useState<MapEngine>('windy');
  const [windyOverlay, setWindyOverlay] = useState<WindyOverlay>('wind');
  const [basemap, setBasemap] = useState<'dark' | 'street'>('dark');
  const [overlay, setOverlay] = useState<OverlayLayer>('radar');
  const [showQuakes, setShowQuakes] = useState(true);
  const [manifest, setManifest] = useState<RadarManifest | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [opacity, setOpacity] = useState(0.72);
  const [error, setError] = useState<string | null>(null);

  // Initialize Leaflet map only when interactive mode is active
  useEffect(() => {
    if (engine !== 'interactive') return;
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [city.lat, city.lon],
      zoom: 5,
      zoomControl: true,
      attributionControl: true,
    });

    const marker = L.circleMarker([city.lat, city.lon], {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: '#38bdf8',
      fillOpacity: 1,
    }).addTo(map);

    map.on('click', async (e: L.LeafletMouseEvent) => {
      const clickedCity = await reverseGeocode(e.latlng.lat, e.latlng.lng);
      onInspectLocation(clickedCity);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      overlayLayerRef.current = null;
      baseLayerRef.current = null;
      quakeLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  // Plot recent earthquake epicenter pins in Inspect mode
  useEffect(() => {
    if (engine !== 'interactive') return;
    const map = mapRef.current;
    if (!map) return;

    if (quakeLayerRef.current) {
      map.removeLayer(quakeLayerRef.current);
      quakeLayerRef.current = null;
    }

    if (!showQuakes || earthquakes.length === 0) return;

    const group = L.layerGroup();
    for (const q of earthquakes) {
      const color = q.magnitude >= 5.5 ? '#fb7185' : q.magnitude >= 4.0 ? '#fbbf24' : '#34d399';
      const radius = Math.max(6, Math.min(18, q.magnitude * 2.8));
      const marker = L.circleMarker([q.lat, q.lon], {
        radius,
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.35,
      });
      const hoursAgo = Math.max(1, Math.floor((Date.now() - q.time) / 3600000));
      const ago = hoursAgo < 24 ? `${hoursAgo}h ago` : `${Math.floor(hoursAgo / 24)}d ago`;
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.4;color:#0f172a;">
          <strong>M${q.magnitude.toFixed(1)}</strong> — ${q.place}<br/>
          ${q.distanceKm} km away · Depth ${Math.round(q.depthKm)} km · ${ago}<br/>
          <a href="${q.url}" target="_blank" rel="noreferrer" style="color:#0284c7;font-weight:600;">USGS Report →</a>
        </div>`,
      );
      marker.addTo(group);
    }

    group.addTo(map);
    quakeLayerRef.current = group;
  }, [engine, earthquakes, showQuakes]);

  // Free no-key basemap layer
  useEffect(() => {
    if (engine !== 'interactive') return;
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }

    const group = L.layerGroup();
    if (basemap === 'dark') {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; RainViewer / OpenWeatherMap',
          maxZoom: 16,
        },
      ).addTo(group);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 16,
          opacity: 0.9,
        },
      ).addTo(group);
    } else {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 18,
      }).addTo(group);
    }

    group.addTo(map);
    group.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) layer.bringToBack();
    });
    baseLayerRef.current = group;
  }, [engine, basemap]);

  // Re-center map & marker when active city changes
  useEffect(() => {
    if (engine !== 'interactive') return;
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setLatLng([city.lat, city.lon]);
    map.flyTo([city.lat, city.lon], Math.max(map.getZoom(), 5), { duration: 0.8 });
  }, [engine, city.lat, city.lon]);

  // Fetch RainViewer frames only when Radar tab is selected
  useEffect(() => {
    if (engine !== 'interactive' || overlay !== 'radar' || manifest) return;
    const controller = new AbortController();
    fetchRadarManifest(controller.signal)
      .then((m) => {
        setManifest(m);
        setFrameIdx(Math.max(0, m.frames.length - 1));
        setError(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Live radar frames are temporarily unavailable.');
        }
      });
    return () => controller.abort();
  }, [engine, overlay, manifest]);

  // Swap interactive weather overlay layer cleanly
  useEffect(() => {
    if (engine !== 'interactive') return;
    const map = mapRef.current;
    if (!map) return;

    if (overlayLayerRef.current) {
      map.removeLayer(overlayLayerRef.current);
      overlayLayerRef.current = null;
    }

    setError(null);

    if (overlay === 'radar') {
      if (!manifest || manifest.frames.length === 0) return;
      const frame = manifest.frames[frameIdx];
      if (!frame) return;
      const url = `${manifest.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;
      overlayLayerRef.current = L.tileLayer(url, {
        opacity,
        zIndex: 10,
        maxNativeZoom: 7,
        maxZoom: 14,
      }).addTo(map);
      return;
    }

    if (!OWM_API_KEY) {
      setError('Add VITE_OWM_API_KEY to enable OpenWeatherMap layers.');
      return;
    }

    const { owmId } = OWM_LAYER_META[overlay];
    const url = `https://tile.openweathermap.org/map/${owmId}/{z}/{x}/{y}.png?appid=${OWM_API_KEY}`;
    const layer = L.tileLayer(url, {
      opacity,
      zIndex: 10,
      maxZoom: 14,
    });

    let failedTiles = 0;
    layer.on('tileerror', () => {
      failedTiles += 1;
      if (failedTiles >= 2) {
        setError(
          'OpenWeatherMap key returned 401 (still activating). Switch to Animated Global (Windy) for instant live global maps!',
        );
      }
    });
    layer.on('tileload', () => {
      failedTiles = 0;
      setError(null);
    });

    layer.addTo(map);
    overlayLayerRef.current = layer;
  }, [engine, overlay, manifest, frameIdx, opacity]);

  // Animation loop when playing RainViewer radar
  useEffect(() => {
    if (engine !== 'interactive' || overlay !== 'radar' || !playing || !manifest || manifest.frames.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % manifest.frames.length);
    }, 650);
    return () => window.clearInterval(timer);
  }, [engine, overlay, playing, manifest]);

  const activeFrameTime =
    engine === 'interactive' && overlay === 'radar' && manifest && manifest.frames[frameIdx]
      ? new Date(manifest.frames[frameIdx].time * 1000).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Live';

  const interactiveTabs: Array<{ id: OverlayLayer; label: string }> = [
    { id: 'radar', label: 'Radar' },
    ...(OWM_API_KEY
      ? (['temp', 'clouds', 'rain', 'wind', 'pressure'] as const).map((id) => ({
          id,
          label: OWM_LAYER_META[id].label,
        }))
      : []),
  ];

  const windyUrl = `https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=5&overlay=${windyOverlay}&product=ecmwf&level=surface&lat=${city.lat.toFixed(3)}&lon=${city.lon.toFixed(3)}&detailLat=${city.lat.toFixed(3)}&detailLon=${city.lon.toFixed(3)}&marker=true`;

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Radar className="h-4 w-4 text-sky-300" />
            Live Weather Map
          </h2>
          {engine === 'interactive' && (
            <p className="text-xs text-white/60">
              Click anywhere on the map to detect weather at those coordinates
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-chip flex items-center rounded-xl p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setEngine('windy')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                engine === 'windy' ? 'bg-sky-400/30 text-white' : 'text-white/65 hover:text-white'
              }`}
            >
              <Globe className="h-3 w-3" />
              Animated
            </button>
            <button
              type="button"
              onClick={() => setEngine('interactive')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                engine === 'interactive'
                  ? 'bg-sky-400/30 text-white'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <MapIcon className="h-3 w-3" />
              Inspect
            </button>
          </div>

          <span className="glass-chip rounded-xl px-2.5 py-1 text-xs font-medium text-sky-100 tabular-nums">
            {activeFrameTime}
          </span>

          {engine === 'interactive' && (
            <button
              type="button"
              onClick={() => mapRef.current?.flyTo([city.lat, city.lon], 6, { duration: 0.6 })}
              title="Recenter on active city"
              className="glass-chip rounded-xl p-1.5 text-white/80 hover:text-white cursor-pointer"
            >
              <Crosshair className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Layer selector */}
      <div className="no-scrollbar mt-3 flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <Layers className="h-3.5 w-3.5 shrink-0 text-white/50 mr-0.5" />
          {engine === 'windy'
            ? WINDY_TABS.map((tab) => {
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
              })
            : interactiveTabs.map((tab) => {
                const active = overlay === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setOverlay(tab.id);
                    }}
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

        {engine === 'interactive' && (
          <div className="flex items-center gap-1.5">
            {earthquakes.length > 0 && (
              <button
                type="button"
                onClick={() => setShowQuakes((v) => !v)}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  showQuakes
                    ? 'bg-amber-400/25 border border-amber-300/40 text-amber-100'
                    : 'glass-chip text-white/60 hover:text-white'
                }`}
              >
                <Activity className="h-3 w-3" />
                Quakes ({earthquakes.length})
              </button>
            )}
            <div className="glass-chip flex items-center rounded-xl p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setBasemap('dark')}
                className={`rounded-lg px-2 py-0.5 transition-colors cursor-pointer ${
                  basemap === 'dark' ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                Dark
              </button>
              <button
                type="button"
                onClick={() => setBasemap('street')}
                className={`rounded-lg px-2 py-0.5 transition-colors cursor-pointer ${
                  basemap === 'street' ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                Street
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Map viewport */}
      <div className="relative mt-3 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/60">
        {engine === 'windy' ? (
          <iframe
            key={`${windyOverlay}-${city.lat.toFixed(2)}-${city.lon.toFixed(2)}`}
            title={`Live ${windyOverlay} weather map for ${city.name}`}
            src={windyUrl}
            className="h-72 sm:h-80 w-full border-0"
            loading="lazy"
          />
        ) : (
          <>
            <div ref={containerRef} className="h-72 sm:h-80 w-full z-10" />
            {error && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 px-4 text-center text-sm text-white/85">
                {error}
              </div>
            )}
          </>
        )}
      </div>

      {engine === 'interactive' && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {overlay === 'radar' && manifest && manifest.frames.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="flex items-center gap-1.5 rounded-xl bg-sky-400/25 border border-sky-300/35 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-400/35 cursor-pointer"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pause' : 'Play'}
              </button>

              <input
                type="range"
                min={0}
                max={Math.max(0, manifest.frames.length - 1)}
                value={frameIdx}
                onChange={(e) => {
                  setPlaying(false);
                  setFrameIdx(Number(e.target.value));
                }}
                aria-label="Radar timeline"
                className="flex-1 min-w-[120px] accent-sky-400 cursor-pointer"
              />
            </>
          )}

          <label className="ml-auto flex items-center gap-2 text-xs text-white/70">
            <span>Opacity</span>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-24 accent-sky-400 cursor-pointer"
            />
          </label>
        </div>
      )}
    </section>
  );
}
