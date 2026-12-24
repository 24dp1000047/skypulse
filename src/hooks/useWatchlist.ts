import { useCallback, useEffect, useState } from 'react';
import type { City } from '../types/weather';

const WATCHLIST_KEY = 'skypulse:v2:recents';
const ACTIVE_KEY = 'skypulse:v1:activeCity';

export const FALLBACK_CITY: City = {
  id: 'default-del',
  name: 'New Delhi',
  region: 'Delhi',
  country: 'India',
  lat: 28.6139,
  lon: 77.209,
};

function sameCity(a: City, b: City): boolean {
  return a.id === b.id || (Math.abs(a.lat - b.lat) < 0.02 && Math.abs(a.lon - b.lon) < 0.02);
}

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
    return saved ?? [];
  });

  const [activeCity, setActiveCityState] = useState<City>(() => {
    const saved = safeReadJson<City>(ACTIVE_KEY);
    return saved ?? FALLBACK_CITY;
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

  // Move any visited city to the front of recently visited list (max 8)
  const selectCity = useCallback((city: City) => {
    setActiveCityState(city);
    setCities((prev) => [city, ...prev.filter((c) => !sameCity(c, city))].slice(0, 8));
  }, []);

  const isPinned = useCallback(
    (city: City) => cities.some((c) => sameCity(c, city)),
    [cities],
  );

  const togglePin = useCallback((city: City) => {
    setCities((prev) => {
      const exists = prev.some((c) => sameCity(c, city));
      if (exists) {
        return prev.filter((c) => !sameCity(c, city));
      }
      return [city, ...prev].slice(0, 8);
    });
  }, []);

  const removeCity = useCallback((id: string) => {
    setCities((prev) => prev.filter((c) => c.id !== id));
  }, []);

  return { cities, activeCity, selectCity, isPinned, togglePin, removeCity };
}
