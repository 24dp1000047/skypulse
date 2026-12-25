import { useCallback, useEffect, useRef, useState } from 'react';
import type { City, WeatherForecast } from '../types/weather';
import { fetchForecast, getCachedForecast } from '../lib/api';

export function useWeather(city: City | null) {
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usingCache, setUsingCache] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (targetCity: City, forceRefresh = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);
    const cached = getCachedForecast(targetCity.lat, targetCity.lon);

    if (cached) {
      setForecast({ ...cached.value, city: targetCity });
      setUsingCache(!cached.isFresh);
      setLoading(false);
      if (cached.isFresh && !forceRefresh) {
        return;
      }
      setRefreshing(true);
    } else {
      setLoading(true);
      setUsingCache(false);
    }

    try {
      const fresh = await fetchForecast(targetCity, controller.signal);
      if (controller.signal.aborted) return;
      setForecast(fresh);
      setUsingCache(false);
      setError(null);
    } catch (err) {
      if (controller.signal.aborted) return;
      const message = err instanceof Error ? err.message : 'Unable to fetch weather data.';
      if (cached) {
        setUsingCache(true);
        setError(`Showing saved forecast — ${message}`);
      } else {
        setError(message);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!city) return;
    void load(city);

    // Auto-refresh live weather every 3 minutes while tab is active
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void load(city, true);
      }
    }, 3 * 60 * 1000);

    // Refresh immediately when returning to the tab / app
    const onVisible = () => {
      if (!document.hidden) {
        void load(city);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      abortRef.current?.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [city, load]);

  const refresh = useCallback(() => {
    if (city) void load(city, true);
  }, [city, load]);

  return { forecast, loading, refreshing, error, usingCache, refresh };
}
