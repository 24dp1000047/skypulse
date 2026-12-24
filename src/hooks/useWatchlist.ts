import { useCallback, useEffect, useState } from 'react';
import type { City } from '../types/weather';

const WATCHLIST_KEY = 'skypulse:v1:watchlist';
const ACTIVE_KEY = 'skypulse:v1:activeCity';

export const DEFAULT_CITIES: City[] = [
  { id: 'default-nyc', name: 'New York', region: 'New York', country: 'United States', lat: 40.7128, lon: -74.006 },
  { id: 'default-lon', name: 'London', region: 'England', country: 'United Kingdom', lat: 51.5072, lon: -0.1276 },
  { id: 'default-tok', name: 'Tokyo', region: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503 },
  { id: 'default-del', name: 'New Delhi', region: 'Delhi', country: 'India', lat: 28.6139, lon: 77.209 },
];

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function useWatchlist() {
  const [cities, setCities] = useState<City[]>(() => {
    const saved = safeReadJson<City[]>(WATCHLIST_KEY);
    return saved && saved.length > 0 ? saved : DEFAULT_CITIES;
  });

  const [activeCity, setActiveCityState] = useState<City>(() => {
    const saved = safeReadJson<City>(ACTIVE_KEY);
    return saved ?? DEFAULT_CITIES[0];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(cities));
    } catch {
      // Ignore storage errors
    }
  }, [cities]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_KEY, JSON.stringify(activeCity));
    } catch {
      // Ignore storage errors
    }
  }, [activeCity]);

  const selectCity = useCallback((city: City) => {
    setActiveCityState(city);
  }, []);

  const isPinned = useCallback(
    (city: City) =>
      cities.some(
        (c) =>
          c.id === city.id ||
          (Math.abs(c.lat - city.lat) < 0.02 && Math.abs(c.lon - city.lon) < 0.02),
      ),
    [cities],
  );

  const togglePin = useCallback((city: City) => {
    setCities((prev) => {
      const exists = prev.some(
        (c) =>
          c.id === city.id ||
          (Math.abs(c.lat - city.lat) < 0.02 && Math.abs(c.lon - city.lon) < 0.02),
      );
      if (exists) {
        if (prev.length <= 1) return prev;
        return prev.filter(
          (c) =>
            !(
              c.id === city.id ||
              (Math.abs(c.lat - city.lat) < 0.02 && Math.abs(c.lon - city.lon) < 0.02)
            ),
        );
      }
      return [city, ...prev].slice(0, 8);
    });
  }, []);

  const removeCity = useCallback((id: string) => {
    setCities((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== id)));
  }, []);

  return { cities, activeCity, selectCity, isPinned, togglePin, removeCity };
}
