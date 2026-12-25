export interface City {
  id: string;
  name: string;
  region?: string;
  country?: string;
  lat: number;
  lon: number;
  timezone?: string;
}

export interface Units {
  temperature: 'c' | 'f';
  speed: 'kmh' | 'mph';
  pressure: 'hpa' | 'inhg';
}

export type ThemeMode =
  | 'auto'
  | 'dusk'
  | 'dark'
  | 'aurora'
  | 'crimson'
  | 'sakura'
  | 'warm'
  | 'ocean'
  | 'forest'
  | 'arctic'
  | 'light';

export interface CurrentWeather {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  dewPoint: number;
  precipitation: number;
  weatherCode: number;
  cloudCover: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  visibility: number;
  isDay: boolean;
  uvIndex: number;
}

export interface HourlyPoint {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitationProbability: number;
  precipitation: number;
  weatherCode: number;
  windSpeed: number;
  windDirection: number;
  uvIndex: number;
  isDay: boolean;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  precipitationProbabilityMax: number;
  precipitationSum: number;
  windSpeedMax: number;
}

export interface AirQuality {
  usAqi: number;
  pm25: number;
  pm10: number;
  ozone: number;
  no2: number;
  updatedAt: string;
}

export interface ModelSnapshot {
  id: 'ecmwf' | 'gfs' | 'icon';
  label: string;
  tempMax: number;
  rainProbMax: number;
  precipSum: number;
}

export interface ModelConsensus {
  models: ModelSnapshot[];
  agreementPct: number;
  tempSpreadC: number;
  ensembleRainProb: number;
  ensembleTempMax: number;
}

export interface WeatherForecast {
  city: City;
  timezone: string;
  utcOffsetSeconds: number;
  current: CurrentWeather;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  airQuality: AirQuality | null;
  consensus?: ModelConsensus | null;
  fetchedAt: number;
}

export type AtmospherePreset =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'overcast'
  | 'rain'
  | 'snow'
  | 'fog'
  | 'thunderstorm';

export interface WmoInfo {
  label: string;
  shortLabel: string;
  icon:
    | 'sun'
    | 'moon'
    | 'cloud-sun'
    | 'cloud-moon'
    | 'cloud'
    | 'cloud-fog'
    | 'cloud-drizzle'
    | 'cloud-rain'
    | 'cloud-snow'
    | 'cloud-lightning';
  preset: AtmospherePreset;
}

export interface Insight {
  id: string;
  label: string;
  detail: string;
  tone: 'info' | 'good' | 'warn';
}

export interface RadarFrame {
  time: number;
  path: string;
}

export interface RadarManifest {
  host: string;
  frames: RadarFrame[];
}

export interface EarthquakeEvent {
  id: string;
  magnitude: number;
  place: string;
  time: number;
  depthKm: number;
  distanceKm: number;
  lat: number;
  lon: number;
  url: string;
  source?: 'USGS' | 'EMSC';
}
