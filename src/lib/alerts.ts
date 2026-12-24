import type { EarthquakeEvent, WeatherForecast } from '../types/weather';
import { formatHourLabel } from './units';

export type AlertSeverity = 'critical' | 'warning' | 'advisory';

export interface WeatherAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
}

export interface AlertThresholds {
  rainProbPct: number;
  aqiLimit: number;
  windGustKmh: number;
  uvLimit: number;
  notificationsEnabled: boolean;
}

export const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = {
  rainProbPct: 60,
  aqiLimit: 120,
  windGustKmh: 45,
  uvLimit: 8,
  notificationsEnabled: false,
};

export function evaluateAlerts(
  forecast: WeatherForecast,
  thresholds: AlertThresholds,
  earthquakes: EarthquakeEvent[] = [],
): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];
  const { current, hourly, airQuality } = forecast;
  const next12 = hourly.slice(0, 12);

  // Recent earthquake alert within 100 km (last 7 days)
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const nearbyQuake = earthquakes.find(
    (q) => q.distanceKm <= 100 && Date.now() - q.time <= sevenDaysMs,
  );
  if (nearbyQuake) {
    const diffHours = Math.max(1, Math.floor((Date.now() - nearbyQuake.time) / 3600000));
    const timeLabel =
      diffHours < 24 ? `${diffHours}h ago` : `${Math.floor(diffHours / 24)}d ago`;
    alerts.push({
      id: `quake-${nearbyQuake.id}`,
      severity: nearbyQuake.magnitude >= 4.5 || diffHours <= 24 ? 'critical' : 'warning',
      title: `Earthquake Detected Nearby (M${nearbyQuake.magnitude.toFixed(1)})`,
      detail: `${nearbyQuake.place} · ${nearbyQuake.distanceKm} km away · depth ${Math.round(nearbyQuake.depthKm)} km (${timeLabel})`,
    });
  }

  // Thunderstorm / severe weather code
  if (current.weatherCode >= 95 || next12.some((h) => h.weatherCode >= 95)) {
    alerts.push({
      id: 'storm',
      severity: 'critical',
      title: 'Thunderstorm Alert',
      detail: `Storm activity detected or expected around ${forecast.city.name}. Avoid open areas.`,
    });
  }

  // Heavy rain / threshold rain probability
  const peakRain = next12.reduce(
    (max, h) => (h.precipitationProbability > max.precipitationProbability ? h : max),
    next12[0] ?? { precipitationProbability: 0, time: '' },
  );
  if (peakRain && peakRain.precipitationProbability >= thresholds.rainProbPct) {
    alerts.push({
      id: 'rain',
      severity: peakRain.precipitationProbability >= 80 ? 'critical' : 'warning',
      title: 'Rain Threshold Reached',
      detail: `${peakRain.precipitationProbability}% rain chance near ${formatHourLabel(peakRain.time)} (alert set ≥ ${thresholds.rainProbPct}%).`,
    });
  }

  // Extreme temperature
  if (current.apparentTemperature >= 38) {
    alerts.push({
      id: 'heat',
      severity: 'critical',
      title: 'Extreme Heat Warning',
      detail: `Feels like ${Math.round(current.apparentTemperature)}°C. Stay hydrated and limit midday sun.`,
    });
  } else if (current.apparentTemperature <= 2) {
    alerts.push({
      id: 'cold',
      severity: 'warning',
      title: 'Freezing Conditions',
      detail: `Feels like ${Math.round(current.apparentTemperature)}°C. Dress warmly and watch for ice.`,
    });
  }

  // Poor air quality
  if (airQuality && airQuality.usAqi >= thresholds.aqiLimit) {
    alerts.push({
      id: 'aqi',
      severity: airQuality.usAqi >= 175 ? 'critical' : 'warning',
      title: 'Poor Air Quality Alert',
      detail: `US AQI is ${Math.round(airQuality.usAqi)} (alert set ≥ ${thresholds.aqiLimit}). Limit intense outdoor exercise.`,
    });
  }

  // Strong wind gusts
  if (current.windGusts >= thresholds.windGustKmh) {
    alerts.push({
      id: 'wind',
      severity: current.windGusts >= 65 ? 'critical' : 'warning',
      title: 'Strong Wind Gusts',
      detail: `Gusts reaching ${Math.round(current.windGusts)} km/h (alert set ≥ ${thresholds.windGustKmh} km/h).`,
    });
  }

  // High UV
  const peakUv = next12.reduce(
    (max, h) => (h.uvIndex > max.uvIndex ? h : max),
    next12[0] ?? { uvIndex: 0, time: '' },
  );
  if (peakUv && peakUv.uvIndex >= thresholds.uvLimit) {
    alerts.push({
      id: 'uv',
      severity: 'advisory',
      title: 'High UV Exposure',
      detail: `UV index reaches ${peakUv.uvIndex.toFixed(1)} around ${formatHourLabel(peakUv.time)}. SPF 30+ advised.`,
    });
  }

  // Low visibility / dense fog
  if (current.visibility <= 2000) {
    alerts.push({
      id: 'fog',
      severity: 'warning',
      title: 'Low Visibility / Fog',
      detail: `Visibility dropped to ${(current.visibility / 1000).toFixed(1)} km. Drive carefully.`,
    });
  }

  return alerts;
}
