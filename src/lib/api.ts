import type {
  AirQuality,
  City,
  EarthquakeEvent,
  ModelConsensus,
  ModelSnapshot,
  RadarManifest,
  WeatherForecast,
} from '../types/weather';
import { makeCoordKey, readCache, writeCache } from './cache';

const FORECAST_TTL_MS = 2 * 60 * 1000; // 2 minutes for fresher weather
const QUAKE_TTL_MS = 60 * 1000; // 1 minute for live seismic data
const GEO_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RADAR_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface OpenMeteoForecastResponse {
  timezone: string;
  utc_offset_seconds: number;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    dew_point_2m?: number;
    precipitation: number;
    weather_code: number;
    cloud_cover: number;
    pressure_msl: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m: number;
    is_day: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    relative_humidity_2m: number[];
    dew_point_2m: number[];
    precipitation_probability: number[];
    precipitation: number[];
    weather_code: number[];
    wind_speed_10m: number[];
    wind_direction_10m: number[];
    uv_index: number[];
    visibility: number[];
    is_day: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    sunrise: string[];
    sunset: string[];
    uv_index_max: number[];
    precipitation_probability_max: number[];
    precipitation_sum: number[];
    wind_speed_10m_max: number[];
  };
}

interface OpenMeteoAirQualityResponse {
  current?: {
    time?: string;
    us_aqi?: number;
    pm2_5?: number;
    pm10?: number;
    ozone?: number;
    nitrogen_dioxide?: number;
  };
}

interface OpenMeteoGeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    admin1?: string;
    country?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }>;
}

export function getCachedForecast(lat: number, lon: number) {
  return readCache<WeatherForecast>(`forecast:${makeCoordKey(lat, lon)}`);
}

export async function fetchForecast(
  city: City,
  signal?: AbortSignal,
): Promise<WeatherForecast> {
  const weatherParams = new URLSearchParams({
    latitude: city.lat.toFixed(4),
    longitude: city.lon.toFixed(4),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'pressure_msl',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'dew_point_2m',
      'apparent_temperature',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'visibility',
      'wind_speed_10m',
      'wind_direction_10m',
      'uv_index',
      'is_day',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_probability_max',
      'precipitation_sum',
      'wind_speed_10m_max',
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
  });

  const aqiParams = new URLSearchParams({
    latitude: city.lat.toFixed(4),
    longitude: city.lon.toFixed(4),
    current: 'us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide',
    timezone: 'auto',
  });

  const ensembleParams = new URLSearchParams({
    latitude: city.lat.toFixed(4),
    longitude: city.lon.toFixed(4),
    hourly: 'temperature_2m,precipitation_probability,precipitation',
    forecast_days: '1',
    models: 'ecmwf_ifs025,gfs_seamless,icon_seamless',
    timezone: 'auto',
  });

  const [weatherRes, aqiRes, ensembleRes] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${weatherParams.toString()}`, {
      signal,
      cache: 'no-store',
    }),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${aqiParams.toString()}`, {
      signal,
      cache: 'no-store',
    }).catch(() => null),
    fetch(`https://api.open-meteo.com/v1/forecast?${ensembleParams.toString()}`, {
      signal,
      cache: 'no-store',
    }).catch(() => null),
  ]);

  if (!weatherRes.ok) {
    throw new Error(`Weather API error (${weatherRes.status})`);
  }

  const weatherJson = (await weatherRes.json()) as OpenMeteoForecastResponse;

  let airQuality: AirQuality | null = null;
  if (aqiRes && aqiRes.ok) {
    try {
      const aqiJson = (await aqiRes.json()) as OpenMeteoAirQualityResponse;
      if (aqiJson.current && typeof aqiJson.current.us_aqi === 'number') {
        airQuality = {
          usAqi: aqiJson.current.us_aqi,
          pm25: aqiJson.current.pm2_5 ?? 0,
          pm10: aqiJson.current.pm10 ?? 0,
          ozone: aqiJson.current.ozone ?? 0,
          no2: aqiJson.current.nitrogen_dioxide ?? 0,
          updatedAt: aqiJson.current.time ?? weatherJson.current.time,
        };
      }
    } catch {
      airQuality = null;
    }
  }

  // Align hourly slice to start at the current local hour
  const currentHourPrefix = weatherJson.current.time.slice(0, 13);
  let startIdx = weatherJson.hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
  if (startIdx < 0) startIdx = 0;

  const currentDewPoint = weatherJson.hourly.dew_point_2m[startIdx] ?? weatherJson.current.temperature_2m - 4;
  const currentVisibility = weatherJson.hourly.visibility[startIdx] ?? 10000;
  const currentUv = weatherJson.hourly.uv_index[startIdx] ?? 0;

  const hourly = weatherJson.hourly.time.slice(startIdx, startIdx + 24).map((time, offset) => {
    const i = startIdx + offset;
    return {
      time,
      temperature: weatherJson.hourly.temperature_2m[i] ?? 0,
      apparentTemperature: weatherJson.hourly.apparent_temperature[i] ?? 0,
      humidity: weatherJson.hourly.relative_humidity_2m[i] ?? 0,
      precipitationProbability: weatherJson.hourly.precipitation_probability[i] ?? 0,
      precipitation: weatherJson.hourly.precipitation[i] ?? 0,
      weatherCode: weatherJson.hourly.weather_code[i] ?? 0,
      windSpeed: weatherJson.hourly.wind_speed_10m[i] ?? 0,
      windDirection: weatherJson.hourly.wind_direction_10m[i] ?? 0,
      uvIndex: weatherJson.hourly.uv_index[i] ?? 0,
      isDay: (weatherJson.hourly.is_day[i] ?? 1) === 1,
    };
  });

  const daily = weatherJson.daily.time.map((date, i) => ({
    date,
    weatherCode: weatherJson.daily.weather_code[i] ?? 0,
    tempMax: weatherJson.daily.temperature_2m_max[i] ?? 0,
    tempMin: weatherJson.daily.temperature_2m_min[i] ?? 0,
    sunrise: weatherJson.daily.sunrise[i] ?? '',
    sunset: weatherJson.daily.sunset[i] ?? '',
    uvIndexMax: weatherJson.daily.uv_index_max[i] ?? 0,
    precipitationProbabilityMax: weatherJson.daily.precipitation_probability_max[i] ?? 0,
    precipitationSum: weatherJson.daily.precipitation_sum[i] ?? 0,
    windSpeedMax: weatherJson.daily.wind_speed_10m_max[i] ?? 0,
  }));

  let consensus: ModelConsensus | null = null;
  if (ensembleRes && ensembleRes.ok) {
    try {
      const eJson = (await ensembleRes.json()) as {
        hourly?: Record<string, Array<number | null> | undefined>;
      };
      const eh = eJson.hourly;
      if (eh) {
        const defs: Array<{ id: ModelSnapshot['id']; label: string; suffix: string }> = [
          { id: 'ecmwf', label: 'ECMWF', suffix: 'ecmwf_ifs025' },
          { id: 'gfs', label: 'GFS', suffix: 'gfs_seamless' },
          { id: 'icon', label: 'ICON', suffix: 'icon_seamless' },
        ];
        const models: ModelSnapshot[] = [];
        for (const d of defs) {
          const temps = (eh[`temperature_2m_${d.suffix}`] ?? []).filter(
            (v): v is number => typeof v === 'number',
          );
          const probs = (eh[`precipitation_probability_${d.suffix}`] ?? []).filter(
            (v): v is number => typeof v === 'number',
          );
          const precips = (eh[`precipitation_${d.suffix}`] ?? []).filter(
            (v): v is number => typeof v === 'number',
          );
          if (temps.length > 0) {
            models.push({
              id: d.id,
              label: d.label,
              tempMax: Math.max(...temps),
              rainProbMax: probs.length > 0 ? Math.max(...probs) : 0,
              precipSum: precips.reduce((a, b) => a + b, 0),
            });
          }
        }
        if (models.length >= 2) {
          const maxTemps = models.map((m) => m.tempMax);
          const tempSpreadC = Math.max(...maxTemps) - Math.min(...maxTemps);
          const probs = models.map((m) => m.rainProbMax);
          const rainSpread = Math.max(...probs) - Math.min(...probs);
          const agreementPct = Math.round(
            Math.max(35, Math.min(99, 100 - tempSpreadC * 8 - rainSpread * 0.35)),
          );
          consensus = {
            models,
            agreementPct,
            tempSpreadC,
            ensembleRainProb: Math.round(probs.reduce((a, b) => a + b, 0) / probs.length),
            ensembleTempMax: maxTemps.reduce((a, b) => a + b, 0) / maxTemps.length,
          };
        }
      }
    } catch {
      consensus = null;
    }
  }

  const forecast: WeatherForecast = {
    city,
    timezone: weatherJson.timezone,
    utcOffsetSeconds: weatherJson.utc_offset_seconds,
    current: {
      time: weatherJson.current.time,
      temperature: weatherJson.current.temperature_2m,
      apparentTemperature: weatherJson.current.apparent_temperature,
      humidity: weatherJson.current.relative_humidity_2m,
      dewPoint: currentDewPoint,
      precipitation: weatherJson.current.precipitation,
      weatherCode: weatherJson.current.weather_code,
      cloudCover: weatherJson.current.cloud_cover,
      pressure: weatherJson.current.pressure_msl,
      windSpeed: weatherJson.current.wind_speed_10m,
      windDirection: weatherJson.current.wind_direction_10m,
      windGusts: weatherJson.current.wind_gusts_10m,
      visibility: currentVisibility,
      isDay: weatherJson.current.is_day === 1,
      uvIndex: currentUv,
    },
    hourly,
    daily,
    airQuality,
    consensus,
    fetchedAt: Date.now(),
  };

  writeCache(`forecast:${makeCoordKey(city.lat, city.lon)}`, forecast, FORECAST_TTL_MS);
  return forecast;
}

export async function searchCities(query: string, signal?: AbortSignal): Promise<City[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const cacheKey = `geo:v2:${trimmed.toLowerCase()}`;
  const cached = readCache<City[]>(cacheKey);
  if (cached?.isFresh) {
    return cached.value;
  }

  const omParams = new URLSearchParams({
    name: trimmed,
    count: '6',
    language: 'en',
    format: 'json',
  });

  const nomParams = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    limit: '6',
    addressdetails: '1',
    'accept-language': 'en',
  });

  const [omRes, nomRes] = await Promise.all([
    fetch(`https://geocoding-api.open-meteo.com/v1/search?${omParams.toString()}`, { signal }).catch(
      () => null,
    ),
    fetch(`https://nominatim.openstreetmap.org/search?${nomParams.toString()}`, {
      signal,
    }).catch(() => null),
  ]);

  const combined: City[] = [];

  // Put exact hyper-local Nominatim matches (villages, towns, suburbs) first
  if (nomRes && nomRes.ok) {
    try {
      const nomJson = (await nomRes.json()) as Array<{
        place_id: number;
        name?: string;
        display_name: string;
        lat: string;
        lon: string;
        address?: {
          village?: string;
          hamlet?: string;
          suburb?: string;
          neighbourhood?: string;
          town?: string;
          city?: string;
          county?: string;
          state_district?: string;
          state?: string;
          country?: string;
        };
      }>;

      for (const item of nomJson) {
        const addr = item.address ?? {};
        const name =
          item.name ||
          addr.village ||
          addr.hamlet ||
          addr.suburb ||
          addr.neighbourhood ||
          addr.town ||
          addr.city ||
          item.display_name.split(',')[0];
        const lat = Number.parseFloat(item.lat);
        const lon = Number.parseFloat(item.lon);
        if (!name || Number.isNaN(lat) || Number.isNaN(lon)) continue;
        const rawParts = [addr.county || addr.state_district || addr.city, addr.state];
        const regionParts = rawParts.filter(
          (p): p is string => typeof p === 'string' && p.length > 0 && p.toLowerCase() !== name.toLowerCase(),
        );
        combined.push({
          id: `nom-${item.place_id}`,
          name,
          region: [...new Set(regionParts)].join(', ') || undefined,
          country: addr.country,
          lat,
          lon,
        });
      }
    } catch {
      // Ignore parse error
    }
  }

  if (omRes && omRes.ok) {
    try {
      const json = (await omRes.json()) as OpenMeteoGeocodingResponse;
      for (const r of json.results ?? []) {
        const duplicate = combined.some(
          (c) => Math.abs(c.lat - r.latitude) < 0.03 && Math.abs(c.lon - r.longitude) < 0.03,
        );
        if (!duplicate) {
          combined.push({
            id: `city-${r.id}`,
            name: r.name,
            region: r.admin1,
            country: r.country,
            lat: r.latitude,
            lon: r.longitude,
            timezone: r.timezone,
          });
        }
      }
    } catch {
      // Ignore parse error
    }
  }

  const finalResults = combined.slice(0, 8);
  if (finalResults.length > 0) {
    writeCache(cacheKey, finalResults, GEO_TTL_MS);
  }
  return finalResults;
}

export async function reverseGeocode(lat: number, lon: number, signal?: AbortSignal): Promise<City> {
  const fallback: City = {
    id: `pin-${makeCoordKey(lat, lon)}`,
    name: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°`,
    region: 'Exact coordinates',
    lat,
    lon,
  };

  // Primary: OpenStreetMap Nominatim for exact village/suburb/town precision
  try {
    const nomParams = new URLSearchParams({
      lat: lat.toFixed(6),
      lon: lon.toFixed(6),
      format: 'jsonv2',
      zoom: '16',
      addressdetails: '1',
      'accept-language': 'en',
    });
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${nomParams.toString()}`,
      { signal },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          village?: string;
          hamlet?: string;
          suburb?: string;
          neighbourhood?: string;
          quarter?: string;
          town?: string;
          city?: string;
          county?: string;
          state_district?: string;
          state?: string;
          country?: string;
        };
      };
      const addr = data.address ?? {};
      const exactName =
        addr.village ||
        addr.hamlet ||
        addr.neighbourhood ||
        addr.suburb ||
        addr.quarter ||
        addr.town ||
        addr.city;
      if (exactName) {
        const rawParts = [addr.county || addr.state_district || addr.city, addr.state];
        const regionParts = rawParts.filter(
          (p): p is string => typeof p === 'string' && p.length > 0 && p.toLowerCase() !== exactName.toLowerCase(),
        );
        return {
          id: `pin-${makeCoordKey(lat, lon)}`,
          name: exactName,
          region: [...new Set(regionParts)].join(', ') || undefined,
          country: addr.country,
          lat,
          lon,
        };
      }
    }
  } catch {
    // Fall through to BigDataCloud
  }

  // Fallback: BigDataCloud (prefer locality over city for village/town precision)
  try {
    const params = new URLSearchParams({
      latitude: lat.toFixed(5),
      longitude: lon.toFixed(5),
      localityLanguage: 'en',
    });
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?${params.toString()}`,
      { signal },
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      locality?: string;
      city?: string;
      principalSubdivision?: string;
      countryName?: string;
    };
    const name = data.locality || data.city || data.principalSubdivision;
    if (!name) return fallback;
    const rawParts = [data.city, data.principalSubdivision];
    const regionParts = rawParts.filter(
      (p): p is string => typeof p === 'string' && p.length > 0 && p.toLowerCase() !== name.toLowerCase(),
    );
    return {
      id: `pin-${makeCoordKey(lat, lon)}`,
      name,
      region: [...new Set(regionParts)].join(', ') || undefined,
      country: data.countryName,
      lat,
      lon,
    };
  } catch {
    return fallback;
  }
}

export async function fetchRadarManifest(signal?: AbortSignal): Promise<RadarManifest> {
  const cached = readCache<RadarManifest>('radar:manifest');
  if (cached?.isFresh) {
    return cached.value;
  }

  const res = await fetch('https://api.rainviewer.com/public/weather-maps.json', { signal });
  if (!res.ok) {
    throw new Error('Unable to load radar frames');
  }
  const json = (await res.json()) as {
    host: string;
    radar?: {
      past?: Array<{ time: number; path: string }>;
      nowcast?: Array<{ time: number; path: string }>;
    };
  };

  const frames = [...(json.radar?.past ?? []), ...(json.radar?.nowcast ?? [])].slice(-12);
  const manifest: RadarManifest = {
    host: json.host || 'https://tilecache.rainviewer.com',
    frames,
  };
  writeCache('radar:manifest', manifest, RADAR_TTL_MS);
  return manifest;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchRecentEarthquakes(
  lat: number,
  lon: number,
  radiusKm = 500,
  signal?: AbortSignal,
  forceRefresh = false,
): Promise<EarthquakeEvent[]> {
  const cacheKey = `quakes:v2:${makeCoordKey(lat, lon)}:${radiusKm}`;
  if (!forceRefresh) {
    const cached = readCache<EarthquakeEvent[]>(cacheKey);
    if (cached?.isFresh) {
      return cached.value;
    }
  }

  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const maxRadiusDeg = Math.max(1, radiusKm / 111.32);

  const usgsParams = new URLSearchParams({
    format: 'geojson',
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    maxradiuskm: String(radiusKm),
    starttime: startDate,
    orderby: 'time',
    limit: '12',
  });

  const emscParams = new URLSearchParams({
    format: 'json',
    lat: lat.toFixed(4),
    lon: lon.toFixed(4),
    maxradius: maxRadiusDeg.toFixed(2),
    start: startDate,
    orderby: 'time',
    limit: '12',
  });

  const [usgsResult, emscResult] = await Promise.allSettled([
    fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?${usgsParams.toString()}`, {
      signal,
      cache: 'no-store',
    }),
    fetch(`https://www.seismicportal.eu/fdsnws/event/1/query?${emscParams.toString()}`, {
      signal,
      cache: 'no-store',
    }),
  ]);

  const combined: EarthquakeEvent[] = [];

  // Primary: USGS (richest place naming & official event reports)
  if (usgsResult.status === 'fulfilled' && usgsResult.value.ok) {
    try {
      const json = (await usgsResult.value.json()) as {
        features?: Array<{
          id: string;
          properties: {
            mag: number | null;
            place: string | null;
            time: number;
            url: string;
          };
          geometry: {
            coordinates: [number, number, number];
          };
        }>;
      };
      for (const f of json.features ?? []) {
        const [eLon, eLat, depth] = f.geometry.coordinates;
        combined.push({
          id: `usgs-${f.id}`,
          magnitude: f.properties.mag ?? 0,
          place: f.properties.place ?? 'Nearby region',
          time: f.properties.time,
          depthKm: Math.max(0, depth ?? 0),
          distanceKm: Math.round(haversineKm(lat, lon, eLat, eLon)),
          lat: eLat,
          lon: eLon,
          url: f.properties.url,
          source: 'USGS',
        });
      }
    } catch {
      // Ignore parse errors
    }
  }

  // Secondary: EMSC (catches smaller M2.0–3.9 regional tremors faster, especially in India/Himalayas)
  if (emscResult.status === 'fulfilled' && emscResult.value.ok) {
    try {
      const json = (await emscResult.value.json()) as {
        features?: Array<{
          id: string;
          properties: {
            mag?: number | null;
            flynn_region?: string | null;
            time?: string;
            depth?: number | null;
            unid?: string;
          };
          geometry: {
            coordinates: [number, number, number?];
          };
        }>;
      };
      for (const f of json.features ?? []) {
        const [eLon, eLat, geoDepth] = f.geometry.coordinates;
        const timeMs = f.properties.time ? Date.parse(f.properties.time) : 0;
        if (!timeMs || Number.isNaN(timeMs)) continue;
        const dist = Math.round(haversineKm(lat, lon, eLat, eLon));
        if (dist > radiusKm) continue;

        // Deduplicate against already-loaded USGS events (within 3 min & 60 km)
        const isDuplicate = combined.some(
          (existing) =>
            Math.abs(existing.time - timeMs) < 3 * 60 * 1000 &&
            haversineKm(existing.lat, existing.lon, eLat, eLon) < 60,
        );
        if (isDuplicate) continue;

        const rawDepth =
          typeof f.properties.depth === 'number' ? f.properties.depth : (geoDepth ?? 10);
        const eventId = f.properties.unid || f.id;
        combined.push({
          id: `emsc-${eventId}`,
          magnitude: f.properties.mag ?? 0,
          place: f.properties.flynn_region
            ? f.properties.flynn_region
                .toLowerCase()
                .replace(/\b\w/g, (ch) => ch.toUpperCase())
            : 'Nearby region',
          time: timeMs,
          depthKm: Math.max(0, Math.abs(rawDepth)),
          distanceKm: dist,
          lat: eLat,
          lon: eLon,
          url: `https://www.emsc-csem.org/Earthquake_information/earthquake.php?id=${encodeURIComponent(eventId)}`,
          source: 'EMSC',
        });
      }
    } catch {
      // Ignore parse errors
    }
  }

  // Only throw if both APIs failed completely
  if (
    combined.length === 0 &&
    (usgsResult.status === 'rejected' || !usgsResult.value.ok) &&
    (emscResult.status === 'rejected' || !emscResult.value.ok)
  ) {
    throw new Error('Unable to reach earthquake feeds');
  }

  const sorted = combined.sort((a, b) => b.time - a.time).slice(0, 12);
  writeCache(cacheKey, sorted, QUAKE_TTL_MS);
  return sorted;
}
