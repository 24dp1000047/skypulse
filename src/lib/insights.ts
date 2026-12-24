import type { Insight, WeatherForecast } from '../types/weather';
import { formatHourLabel } from './units';

export function generateInsights(forecast: WeatherForecast): Insight[] {
  const insights: Insight[] = [];
  const next12 = forecast.hourly.slice(0, 12);

  // Umbrella / Rain insight
  const rainHour = next12.find((h) => h.precipitationProbability >= 45 || h.precipitation >= 0.4);
  if (rainHour) {
    insights.push({
      id: 'umbrella',
      label: 'Umbrella advised',
      detail: `${rainHour.precipitationProbability}% rain chance around ${formatHourLabel(rainHour.time)}`,
      tone: 'warn',
    });
  } else {
    insights.push({
      id: 'dry',
      label: 'Dry window ahead',
      detail: 'Low rain probability for the next 12 hours',
      tone: 'good',
    });
  }

  // UV insight
  const peakUv = next12.reduce((max, h) => (h.uvIndex > max.uvIndex ? h : max), next12[0] ?? { uvIndex: 0, time: '' });
  if (peakUv && peakUv.uvIndex >= 6) {
    insights.push({
      id: 'uv',
      label: 'High UV peak',
      detail: `UV ${Math.round(peakUv.uvIndex)} near ${formatHourLabel(peakUv.time)} — SPF recommended`,
      tone: 'warn',
    });
  }

  // Air quality insight
  if (forecast.airQuality) {
    const aqi = forecast.airQuality.usAqi;
    if (aqi > 100) {
      insights.push({
        id: 'aqi',
        label: 'Reduced air quality',
        detail: `US AQI ${Math.round(aqi)} — limit intense outdoor exercise`,
        tone: 'warn',
      });
    } else if (aqi <= 50 && forecast.current.windSpeed < 24 && !rainHour) {
      insights.push({
        id: 'run',
        label: 'Great outdoor conditions',
        detail: 'Clean air, light wind, and dry skies right now',
        tone: 'good',
      });
    }
  }

  // Wind insight
  if (forecast.current.windGusts >= 38) {
    insights.push({
      id: 'wind',
      label: 'Gusty winds',
      detail: `Gusts reaching ${Math.round(forecast.current.windGusts)} km/h`,
      tone: 'info',
    });
  }

  return insights.slice(0, 3);
}
