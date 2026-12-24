import { describe, expect, it } from 'vitest';
import {
  convertTemp,
  formatPressure,
  formatSpeed,
  formatTemp,
  formatVisibility,
  getAqiMeta,
  getCompassLabel,
  getUvMeta,
} from './units';
import { getWmoInfo } from './wmo';
import { generateInsights } from './insights';
import { answerWeatherQuestion, buildAiPrediction } from './aiPredictor';
import { DEFAULT_ALERT_THRESHOLDS, evaluateAlerts } from './alerts';
import { getGoldenHours, getMoonPhase } from './celestial';
import type { WeatherForecast } from '../types/weather';

describe('units', () => {
  it('converts and formats temperatures accurately', () => {
    expect(convertTemp(0, 'f')).toBe(32);
    expect(convertTemp(100, 'f')).toBe(212);
    expect(formatTemp(21.6, 'c')).toBe('22°');
    expect(formatTemp(20, 'f')).toBe('68°');
  });

  it('formats speed, pressure, and visibility', () => {
    expect(formatSpeed(100, 'kmh')).toBe('100 km/h');
    expect(formatSpeed(100, 'mph')).toBe('62 mph');
    expect(formatPressure(1013, 'hpa')).toBe('1013 hPa');
    expect(formatPressure(1013, 'inhg')).toBe('29.91 inHg');
    expect(formatVisibility(10000, 'kmh')).toBe('10 km');
    expect(formatVisibility(8046, 'mph')).toBe('5.0 mi');
  });

  it('maps compass bearings and AQI/UV tiers', () => {
    expect(getCompassLabel(0)).toBe('N');
    expect(getCompassLabel(90)).toBe('E');
    expect(getCompassLabel(225)).toBe('SW');
    expect(getCompassLabel(360)).toBe('N');
    expect(getAqiMeta(35).label).toBe('Good');
    expect(getAqiMeta(125).label).toBe('Sensitive');
    expect(getUvMeta(2).label).toBe('Low');
    expect(getUvMeta(8.5).label).toBe('Very High');
  });
});

describe('wmo', () => {
  it('distinguishes day and night atmosphere presets', () => {
    expect(getWmoInfo(0, true).preset).toBe('clear-day');
    expect(getWmoInfo(0, false).preset).toBe('clear-night');
    expect(getWmoInfo(63, true).preset).toBe('rain');
    expect(getWmoInfo(95, false).preset).toBe('thunderstorm');
  });
});

describe('insights', () => {
  const baseForecast: WeatherForecast = {
    city: { id: 'test', name: 'Test City', lat: 0, lon: 0 },
    timezone: 'UTC',
    utcOffsetSeconds: 0,
    fetchedAt: Date.now(),
    airQuality: { usAqi: 30, pm25: 5, pm10: 10, ozone: 30, no2: 5, updatedAt: '' },
    daily: [],
    current: {
      time: '2026-12-24T12:00',
      temperature: 22,
      apparentTemperature: 22,
      humidity: 50,
      dewPoint: 11,
      precipitation: 0,
      weatherCode: 0,
      cloudCover: 10,
      pressure: 1015,
      windSpeed: 10,
      windDirection: 180,
      windGusts: 15,
      visibility: 10000,
      isDay: true,
      uvIndex: 7,
    },
    hourly: Array.from({ length: 12 }, (_, i) => ({
      time: `2026-12-24T${String(12 + i).padStart(2, '0')}:00`,
      temperature: 22,
      apparentTemperature: 22,
      humidity: 50,
      precipitationProbability: i === 4 ? 70 : 5,
      precipitation: i === 4 ? 1.2 : 0,
      weatherCode: i === 4 ? 61 : 0,
      windSpeed: 10,
      windDirection: 180,
      uvIndex: i === 1 ? 8 : 2,
      isDay: true,
    })),
  };

  it('generates umbrella and UV insights from hourly forecast', () => {
    const items = generateInsights(baseForecast);
    expect(items.some((i) => i.id === 'umbrella')).toBe(true);
    expect(items.some((i) => i.id === 'uv')).toBe(true);
  });

  it('builds AI prediction report and answers weather questions', () => {
    const units = { temperature: 'c' as const, speed: 'kmh' as const, pressure: 'hpa' as const };
    const report = buildAiPrediction(baseForecast, units);
    expect(report.rainRiskScore).toBeGreaterThan(0);
    expect(report.comfortScore).toBeGreaterThanOrEqual(0);
    expect(report.comfortScore).toBeLessThanOrEqual(100);
    expect(report.summary).toContain('Test City');

    const ans = answerWeatherQuestion('Should I carry an umbrella?', baseForecast, report, units);
    expect(ans.toLowerCase()).toContain('umbrella');
  });

  it('triggers threshold weather alerts accurately', () => {
    const alertForecast: WeatherForecast = {
      ...baseForecast,
      current: { ...baseForecast.current, weatherCode: 95, windGusts: 55, visibility: 1500 },
      airQuality: { usAqi: 165, pm25: 70, pm10: 110, ozone: 40, no2: 20, updatedAt: '' },
    };
    const alerts = evaluateAlerts(alertForecast, DEFAULT_ALERT_THRESHOLDS);
    expect(alerts.some((a) => a.id === 'storm')).toBe(true);
    expect(alerts.some((a) => a.id === 'rain')).toBe(true);
    expect(alerts.some((a) => a.id === 'aqi')).toBe(true);
    expect(alerts.some((a) => a.id === 'wind')).toBe(true);
    expect(alerts.some((a) => a.id === 'fog')).toBe(true);

    const quakeAlerts = evaluateAlerts(baseForecast, DEFAULT_ALERT_THRESHOLDS, [
      {
        id: 'eq-1',
        magnitude: 4.8,
        place: '17 km NNE of Dharamsala, India',
        time: Date.now() - 2 * 60 * 60 * 1000,
        depthKm: 10,
        distanceKm: 34,
        lat: 32.2,
        lon: 76.3,
        url: 'https://earthquake.usgs.gov',
      },
    ]);
    expect(quakeAlerts.some((a) => a.id === 'quake-eq-1' && a.severity === 'critical')).toBe(true);
  });

  it('calculates moon phase and golden hour windows', () => {
    const moon = getMoonPhase(new Date('2026-12-24T12:00:00Z'));
    expect(moon.illuminationPct).toBeGreaterThanOrEqual(0);
    expect(moon.illuminationPct).toBeLessThanOrEqual(100);
    expect(moon.name.length).toBeGreaterThan(0);

    const gh = getGoldenHours('2026-12-24T07:10', '2026-12-24T17:20');
    expect(gh.morningStart).toBe('7:10 AM');
    expect(gh.morningEnd).toBe('7:55 AM');
    expect(gh.eveningStart).toBe('4:35 PM');
    expect(gh.eveningEnd).toBe('5:20 PM');
  });
});
