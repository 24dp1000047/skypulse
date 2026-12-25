import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AlertCircle, Download, Loader2, WifiOff } from 'lucide-react';
import type { EarthquakeEvent, ThemeMode, Units } from './types/weather';
import { fetchRecentEarthquakes } from './lib/api';
import { generateInsights } from './lib/insights';
import { getThemeDefinition } from './lib/themes';
import { getAtmosphereGradient, getWmoInfo } from './lib/wmo';
import { useGeolocation } from './hooks/useGeolocation';
import { useWatchlist } from './hooks/useWatchlist';
import { useWeather } from './hooks/useWeather';
import { AiWeatherAssistant } from './components/AiWeatherAssistant';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { AtmosphereCanvas } from './components/AtmosphereCanvas';
import { CelestialCard } from './components/CelestialCard';
import { DailyForecast } from './components/DailyForecast';
import { EarthquakePanel } from './components/EarthquakePanel';
import { HeroWeather } from './components/HeroWeather';
import { HourlyScrubber } from './components/HourlyScrubber';
import { MetricGrid } from './components/MetricGrid';
import { SearchBar } from './components/SearchBar';
import { ThemeToggle } from './components/ThemeToggle';
import { UnitToggle } from './components/UnitToggle';
import { WatchlistStrip } from './components/WatchlistStrip';
import { WeatherAlerts } from './components/WeatherAlerts';

const RadarMap = lazy(() => import('./components/RadarMap'));
const THEME_KEY = 'skypulse:v4:theme';
const ANDROID_APK_URL =
  'https://github.com/24dp1000047/skypulse/releases/latest/download/SkyPulse.apk';

export default function App() {
  const { cities, activeCity, selectCity, isPinned, togglePin, removeCity } = useWatchlist();
  const { forecast, loading, refreshing, error, usingCache, refresh } = useWeather(activeCity);
  const { detectLocation, detecting, geoError, clearGeoError } = useGeolocation();

  const [selectedHourIdx, setSelectedHourIdx] = useState<number | null>(null);
  const [nearbyQuakes, setNearbyQuakes] = useState<EarthquakeEvent[]>([]);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY) as ThemeMode | null;
      return saved ?? 'auto';
    } catch {
      return 'auto';
    }
  });
  const [units, setUnits] = useState<Units>({
    temperature: 'c',
    speed: 'kmh',
    pressure: 'hpa',
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const autoLocatedRef = useRef(false);

  // Automatically ask for live location once when the app opens
  useEffect(() => {
    if (autoLocatedRef.current) return;
    autoLocatedRef.current = true;
    void detectLocation().then((detected) => {
      if (detected) {
        selectCity(detected);
      }
    });
  }, [detectLocation, selectCity]);

  // Fetch recent earthquakes within 500 km to feed 100 km alerts (auto-refreshes every 2 min)
  useEffect(() => {
    const controller = new AbortController();
    const fetchQuakes = (force = false) => {
      fetchRecentEarthquakes(activeCity.lat, activeCity.lon, 500, controller.signal, force)
        .then((items) => {
          if (!controller.signal.aborted) {
            setNearbyQuakes(items);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setNearbyQuakes([]);
          }
        });
    };

    fetchQuakes(false);
    const interval = window.setInterval(() => {
      if (!document.hidden) fetchQuakes(true);
    }, 2 * 60 * 1000);
    const onVisible = () => {
      if (!document.hidden) fetchQuakes(true);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [activeCity.lat, activeCity.lon]);

  // Reset hourly scrubber when switching cities
  useEffect(() => {
    setSelectedHourIdx(null);
  }, [activeCity.id]);

  const activeHour =
    selectedHourIdx !== null && forecast?.hourly[selectedHourIdx]
      ? forecast.hourly[selectedHourIdx]
      : null;

  const atmospherePreset = useMemo(() => {
    if (!forecast) return 'clear-night';
    const code = activeHour ? activeHour.weatherCode : forecast.current.weatherCode;
    const isDay = activeHour ? activeHour.isDay : forecast.current.isDay;
    return getWmoInfo(code, isDay).preset;
  }, [forecast, activeHour]);

  const insights = useMemo(() => (forecast ? generateInsights(forecast) : []), [forecast]);

  const handleToggleUnits = () => {
    setUnits((prev) =>
      prev.temperature === 'c'
        ? { temperature: 'f', speed: 'mph', pressure: 'inhg' }
        : { temperature: 'c', speed: 'kmh', pressure: 'hpa' },
    );
  };

  const handleDetectLocation = async () => {
    const detected = await detectLocation();
    if (detected) {
      selectCity(detected);
    }
  };

  const isLiveDay = Boolean(activeHour ? activeHour.isDay : forecast?.current.isDay);

  const backgroundGradient =
    theme === 'auto'
      ? getAtmosphereGradient(atmospherePreset)
      : getThemeDefinition(theme).gradient;

  const isLightTheme = getThemeDefinition(theme).isLight === true;

  return (
    <div
      data-theme={theme}
      data-day-mode={theme === 'auto' && isLiveDay ? 'true' : 'false'}
      className={`relative min-h-screen overflow-x-hidden bg-gradient-to-br ${backgroundGradient} transition-all duration-1000`}
    >
      <AtmosphereCanvas preset={atmospherePreset} />

      <div className="relative z-10 mx-auto max-w-6xl px-3.5 py-3.5 sm:px-5 sm:py-5">
        <AppUpdateBanner />

        {/* Top bar */}
        <header className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-2.5">
            <div className="flex items-center gap-2 shrink-0 pr-0.5">
              <img
                src="/icon.png"
                alt="SkyPulse"
                className="h-9 w-9 rounded-xl object-cover ring-1 ring-white/20 shadow-md shadow-slate-950/40"
              />
              <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                SkyPulse
              </span>
            </div>

            <div className="order-3 w-full sm:order-none sm:flex-1 sm:min-w-0">
              <SearchBar
                onSelectCity={(city) => {
                  clearGeoError();
                  selectCity(city);
                }}
                onDetectLocation={handleDetectLocation}
                detecting={detecting}
              />
            </div>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
              {!Capacitor.isNativePlatform() && (
                <a
                  href={ANDROID_APK_URL}
                  target="_blank"
                  rel="noreferrer"
                  title="Download SkyPulse Android APK"
                  className="flex items-center gap-1.5 rounded-2xl border border-sky-300/40 bg-sky-500/22 px-2.5 py-2 text-xs font-semibold text-white hover:bg-sky-400/32 shadow-sm transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-sky-200 shrink-0" />
                  <span className="sm:hidden">App</span>
                  <span className="hidden md:inline">Android App</span>
                </a>
              )}

              <ThemeToggle theme={theme} onChange={setTheme} />

              <UnitToggle units={units} onToggleTemp={handleToggleUnits} />
            </div>
          </div>

          <WatchlistStrip
            cities={cities}
            activeCity={activeCity}
            onSelect={(city) => {
              clearGeoError();
              selectCity(city);
            }}
            onRemove={removeCity}
          />
        </header>

        {/* Status banners */}
        {(geoError || error || usingCache) && (
          <div className="mt-4 flex flex-col gap-2">
            {geoError && (
              <div className="glass-panel flex items-center justify-between gap-3 rounded-2xl border-amber-300/30 bg-amber-950/35 px-4 py-2.5 text-xs text-amber-100">
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {geoError}
                </span>
                <button
                  type="button"
                  onClick={clearGeoError}
                  className="text-amber-200 underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
            {error && (
              <div className="glass-panel flex items-center gap-2 rounded-2xl border-rose-300/30 bg-rose-950/35 px-4 py-2.5 text-xs text-rose-100">
                <WifiOff className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}

        {/* Main content */}
        <main className="mt-3.5 flex flex-col gap-3.5 sm:gap-4">
          {loading && !forecast ? (
            <div className="glass-panel flex h-72 flex-col items-center justify-center gap-3 rounded-3xl text-white/75">
              <Loader2 className="h-8 w-8 animate-spin text-sky-300" />
              <p className="text-sm">Detecting live weather for {activeCity.name}…</p>
            </div>
          ) : forecast ? (
            <>
              <WeatherAlerts forecast={forecast} earthquakes={nearbyQuakes} />

              <HeroWeather
                forecast={forecast}
                activeHour={activeHour}
                units={units}
                insights={insights}
                pinned={isPinned(forecast.city)}
                refreshing={refreshing}
                onTogglePin={() => togglePin(forecast.city)}
                onRefresh={refresh}
                onResetHour={() => setSelectedHourIdx(null)}
              />

              <HourlyScrubber
                hourly={forecast.hourly}
                selectedIndex={selectedHourIdx}
                units={units}
                isLight={isLightTheme}
                sunsetIso={forecast.daily[0]?.sunset}
                onSelectIndex={setSelectedHourIdx}
              />

              <AiWeatherAssistant forecast={forecast} units={units} />

              <MetricGrid forecast={forecast} units={units} />

              <CelestialCard forecast={forecast} />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4 items-stretch">
                <DailyForecast daily={forecast.daily} units={units} />
                <Suspense
                  fallback={
                    <div className="glass-panel flex h-96 items-center justify-center gap-2 rounded-3xl text-sm text-white/65">
                      <Loader2 className="h-5 w-5 animate-spin text-sky-300" />
                      Loading interactive radar…
                    </div>
                  }
                >
                  <RadarMap city={forecast.city} />
                </Suspense>
              </div>

              <EarthquakePanel city={forecast.city} />
            </>
          ) : null}
        </main>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 pb-4 text-xs text-white/45">
          <span>SkyPulse · Powered by Open-Meteo &amp; RainViewer</span>
          <div className="flex items-center gap-3">
            {!Capacitor.isNativePlatform() && (
              <a
                href={ANDROID_APK_URL}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-sky-300 hover:text-sky-200 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Download Android App (APK)
              </a>
            )}
            {forecast && (
              <span>
                Updated {new Date(forecast.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
