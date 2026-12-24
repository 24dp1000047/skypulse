import { useCallback, useState } from 'react';
import type { City } from '../types/weather';
import { reverseGeocode } from '../lib/api';

export function useGeolocation() {
  const [detecting, setDetecting] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const detectLocation = useCallback((): Promise<City | null> => {
    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported by your browser.');
      return Promise.resolve(null);
    }

    setDetecting(true);
    setGeoError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const city = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
            setDetecting(false);
            resolve(city);
          } catch {
            setDetecting(false);
            resolve(null);
          }
        },
        (err) => {
          setDetecting(false);
          if (err.code === err.PERMISSION_DENIED) {
            setGeoError('Location permission denied. Search for any city instead.');
          } else {
            setGeoError('Could not detect location. Please search manually.');
          }
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
      );
    });
  }, []);

  const clearGeoError = useCallback(() => setGeoError(null), []);

  return { detectLocation, detecting, geoError, clearGeoError };
}
