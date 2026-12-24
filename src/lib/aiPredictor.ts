import type { Units, WeatherForecast } from '../types/weather';
import { formatHourLabel, formatSpeed, formatTemp, getAqiMeta, getUvMeta } from './units';
import { getWmoInfo } from './wmo';

export interface AiPredictionReport {
  summary: string;
  rainRiskScore: number;
  rainRiskLabel: 'Low' | 'Moderate' | 'High' | 'Very High';
  comfortScore: number;
  bestWindow: string;
  outfitAdvice: string;
  confidence: 'High' | 'Medium' | 'Low';
  confidencePct: number;
  fogRiskNote: string | null;
  highlights: Array<{ label: string; value: string; tone: 'good' | 'warn' | 'info' }>;
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

export function buildAiPrediction(forecast: WeatherForecast, units: Units): AiPredictionReport {
  const { current, hourly, daily, airQuality } = forecast;
  const next12 = hourly.slice(0, 12);
  const today = daily[0];

  // Weighted rain risk blended with multi-model ensemble (ECMWF + GFS + ICON) when available
  const maxRainProb = next12.reduce((m, h) => Math.max(m, h.precipitationProbability), 0);
  const avgRainProb =
    next12.reduce((sum, h) => sum + h.precipitationProbability, 0) / Math.max(1, next12.length);
  const pressureBoost = current.pressure < 1008 ? 14 : current.pressure < 1014 ? 5 : -5;
  const humidityBoost = current.humidity > 80 ? 8 : current.humidity < 40 ? -6 : 0;
  const singleModelRain = maxRainProb * 0.68 + avgRainProb * 0.32 + pressureBoost + humidityBoost;
  const consensus = forecast.consensus;
  const rainRiskScore = Math.round(
    clamp(
      consensus
        ? singleModelRain * 0.55 + consensus.ensembleRainProb * 0.45
        : singleModelRain,
    ),
  );

  // Real meteorological dew point spread check for fog/mist risk
  const dewSpread = current.temperature - current.dewPoint;
  const fogRiskNote =
    dewSpread <= 2.2
      ? `Fog/mist likely (dew point spread ${dewSpread.toFixed(1)}°C)`
      : null;

  const rainRiskLabel: AiPredictionReport['rainRiskLabel'] =
    rainRiskScore >= 75
      ? 'Very High'
      : rainRiskScore >= 50
        ? 'High'
        : rainRiskScore >= 25
          ? 'Moderate'
          : 'Low';

  // Comfort score (0-100)
  const tempPenalty = Math.abs(current.apparentTemperature - 22) * 2.2;
  const humidityPenalty = Math.max(0, current.humidity - 65) * 0.6;
  const windPenalty = Math.max(0, current.windSpeed - 18) * 1.1;
  const aqiPenalty = airQuality ? Math.max(0, airQuality.usAqi - 50) * 0.35 : 0;
  const rainPenalty = rainRiskScore * 0.28;
  const comfortScore = Math.round(
    clamp(100 - tempPenalty - humidityPenalty - windPenalty - aqiPenalty - rainPenalty),
  );

  // Scan next 18 hours for the best consecutive 2-hour outdoor window
  const scanHours = hourly.slice(0, 18);
  let bestIdx = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < scanHours.length; i++) {
    const h = scanHours[i];
    const hScore =
      100 -
      Math.abs(h.apparentTemperature - 21) * 2.5 -
      h.precipitationProbability * 0.9 -
      Math.max(0, h.windSpeed - 15) * 1.3 -
      Math.max(0, h.uvIndex - 6) * 3;
    if (hScore > bestScore) {
      bestScore = hScore;
      bestIdx = i;
    }
  }
  const winStart = scanHours[bestIdx];
  const winEnd = scanHours[Math.min(bestIdx + 2, scanHours.length - 1)];
  const bestWindow =
    winStart && winEnd
      ? `${bestIdx === 0 ? 'Now' : formatHourLabel(winStart.time)} – ${formatHourLabel(winEnd.time)}`
      : 'Anytime today';

  // Temperature peak & overnight swing
  const peakHour = next12.reduce((max, h) => (h.temperature > max.temperature ? h : max), next12[0]);
  const rainStartHour = next12.find((h) => h.precipitationProbability >= 45 || h.precipitation >= 0.4);

  // Natural-language summary
  const condition = getWmoInfo(current.weatherCode, current.isDay).label.toLowerCase();
  const tempNow = formatTemp(current.temperature, units.temperature);
  const peakStr = peakHour
    ? `reaching ${formatTemp(peakHour.temperature, units.temperature)} around ${formatHourLabel(peakHour.time)}`
    : '';

  const rainSentence = rainStartHour
    ? `Expect rain risk to climb to ${rainStartHour.precipitationProbability}% near ${formatHourLabel(rainStartHour.time)} — keep an umbrella handy.`
    : rainRiskScore >= 25
      ? `Passing clouds may bring light isolated showers (${rainRiskScore}% risk score).`
      : 'Skies should stay largely dry over the next 12 hours.';

  const summary = `Currently ${condition} at ${tempNow} in ${forecast.city.name}${peakStr ? `, ${peakStr}` : ''}. ${rainSentence}`;

  // Clothing / outfit suggestion
  let outfitAdvice = 'Light breathable layers with comfortable shoes.';
  const t = current.apparentTemperature;
  if (t <= 5) {
    outfitAdvice = 'Heavy insulated coat, warm scarf, and gloves recommended.';
  } else if (t <= 14) {
    outfitAdvice = 'Medium jacket or hoodie layered over a long-sleeve top.';
  } else if (t <= 22) {
    outfitAdvice = 'Light shirt or tee with an optional thin layer for evening cooling.';
  } else if (t <= 30) {
    outfitAdvice = 'Breathable cotton/linen wear, sunglasses, and stay hydrated.';
  } else {
    outfitAdvice = 'Ultra-light loose clothing, sun protection, and plenty of water.';
  }
  if (rainStartHour) {
    outfitAdvice += ' Add a waterproof jacket or compact umbrella.';
  }

  // Confidence computed directly from real multi-model agreement when available
  const confidencePct = consensus
    ? consensus.agreementPct
    : current.pressure >= 1008 && rainRiskScore < 70
      ? 82
      : 64;
  const confidence: AiPredictionReport['confidence'] =
    confidencePct >= 80 ? 'High' : confidencePct >= 60 ? 'Medium' : 'Low';

  const highlights: AiPredictionReport['highlights'] = [
    {
      label: 'Peak Temp',
      value: today ? `${formatTemp(today.tempMax, units.temperature)}` : formatTemp(current.temperature, units.temperature),
      tone: 'info',
    },
    {
      label: 'Best Outdoor Window',
      value: bestWindow,
      tone: 'good',
    },
    {
      label: 'Rain Risk',
      value: `${rainRiskScore}% (${rainRiskLabel})`,
      tone: rainRiskScore >= 50 ? 'warn' : 'good',
    },
  ];

  return {
    summary,
    rainRiskScore,
    rainRiskLabel,
    comfortScore,
    bestWindow,
    outfitAdvice,
    confidence,
    confidencePct,
    fogRiskNote,
    highlights,
  };
}

export function answerWeatherQuestion(
  question: string,
  forecast: WeatherForecast,
  report: AiPredictionReport,
  units: Units,
): string {
  const q = question.toLowerCase();
  const { current, hourly, daily, airQuality } = forecast;
  const next12 = hourly.slice(0, 12);
  const today = daily[0];

  if (q.includes('umbrella') || q.includes('rain') || q.includes('shower') || q.includes('wet')) {
    const rainHr = next12.find((h) => h.precipitationProbability >= 40 || h.precipitation >= 0.3);
    if (rainHr) {
      return `Yes, carry an umbrella. Rain probability rises to ${rainHr.precipitationProbability}% around ${formatHourLabel(rainHr.time)}. Overall next-12h rain risk score is ${report.rainRiskScore}% (${report.rainRiskLabel}).`;
    }
    return `Probably not needed! Rain risk is ${report.rainRiskScore}% (${report.rainRiskLabel}) over the next 12 hours, with dry conditions expected across ${forecast.city.name}.`;
  }

  if (q.includes('run') || q.includes('walk') || q.includes('jog') || q.includes('outdoor') || q.includes('workout') || q.includes('exercise')) {
    const aqiNote = airQuality
      ? ` Current air quality is ${getAqiMeta(airQuality.usAqi).label} (US AQI ${Math.round(airQuality.usAqi)}).`
      : '';
    return `Best outdoor window is **${report.bestWindow}** (comfort score ${report.comfortScore}/100).${aqiNote}`;
  }

  if (q.includes('wear') || q.includes('cloth') || q.includes('jacket') || q.includes('outfit')) {
    return `Right now it feels like ${formatTemp(current.apparentTemperature, units.temperature)}. ${report.outfitAdvice}`;
  }

  if (q.includes('wind') || q.includes('breeze') || q.includes('gust')) {
    const maxWind = next12.reduce((m, h) => Math.max(m, h.windSpeed), current.windSpeed);
    return `Winds are currently ${formatSpeed(current.windSpeed, units.speed)} with gusts up to ${formatSpeed(current.windGusts, units.speed)}. Peak expected wind in the next 12 hours is ${formatSpeed(maxWind, units.speed)}.`;
  }

  if (q.includes('uv') || q.includes('sun') || q.includes('spf') || q.includes('sunscreen')) {
    const uvMax = today?.uvIndexMax ?? current.uvIndex;
    const uvMeta = getUvMeta(uvMax);
    return `Today's peak UV index is ${uvMax.toFixed(1)} (${uvMeta.label}). ${uvMax >= 6 ? 'SPF 30+ sunscreen and sunglasses are strongly advised midday.' : 'Standard sun awareness is sufficient today.'}`;
  }

  if (q.includes('air') || q.includes('aqi') || q.includes('pollut') || q.includes('mask') || q.includes('smoke')) {
    if (!airQuality) {
      return `Air quality readings aren't currently available for ${forecast.city.name}.`;
    }
    const meta = getAqiMeta(airQuality.usAqi);
    return `Air quality in ${forecast.city.name} is **${meta.label}** (US AQI ${Math.round(airQuality.usAqi)}, PM2.5: ${airQuality.pm25.toFixed(1)} µg/m³). ${airQuality.usAqi > 100 ? 'Sensitive groups should reduce prolonged outdoor exertion.' : 'Safe for normal outdoor activities.'}`;
  }

  if (q.includes('tomorrow')) {
    const tmr = daily[1];
    if (tmr) {
      const info = getWmoInfo(tmr.weatherCode, true).label.toLowerCase();
      return `Tomorrow in ${forecast.city.name}: expect ${info} with a high of ${formatTemp(tmr.tempMax, units.temperature)}, low of ${formatTemp(tmr.tempMin, units.temperature)}, and ${tmr.precipitationProbabilityMax}% chance of rain.`;
    }
  }

  if (q.includes('week') || q.includes('7 day') || q.includes('seven day') || q.includes('next few days')) {
    const highs = daily.map((d) => d.tempMax);
    const lows = daily.map((d) => d.tempMin);
    const maxRainDay = daily.reduce(
      (max, d) => (d.precipitationProbabilityMax > max.precipitationProbabilityMax ? d : max),
      daily[0],
    );
    const peakHigh = highs.length ? formatTemp(Math.max(...highs), units.temperature) : '--';
    const lowestLow = lows.length ? formatTemp(Math.min(...lows), units.temperature) : '--';
    const rainNote =
      maxRainDay && maxRainDay.precipitationProbabilityMax >= 35
        ? ` Wettest day looks like ${maxRainDay.date} (${maxRainDay.precipitationProbabilityMax}% chance).`
        : ' Overall week looks mostly dry.';
    return `Over the next 7 days in ${forecast.city.name}, temperatures range between ${lowestLow} and ${peakHigh}.${rainNote}`;
  }

  if (q.includes('tonight') || q.includes('evening') || q.includes('night')) {
    const nightHours = hourly.slice(4, 12);
    const minNight = nightHours.length
      ? Math.min(...nightHours.map((h) => h.temperature))
      : current.temperature - 2;
    const nightRain = nightHours.reduce((m, h) => Math.max(m, h.precipitationProbability), 0);
    return `Tonight in ${forecast.city.name}, temperatures dip around ${formatTemp(minNight, units.temperature)} with up to ${nightRain}% rain chance.${report.fogRiskNote ? ` Note: ${report.fogRiskNote}.` : ''}`;
  }

  if (q.includes('sunrise') || q.includes('sunset') || q.includes('daylight') || q.includes('dark')) {
    if (today?.sunrise && today?.sunset) {
      const sr = today.sunrise.split('T')[1]?.slice(0, 5) ?? today.sunrise;
      const ss = today.sunset.split('T')[1]?.slice(0, 5) ?? today.sunset;
      return `Today in ${forecast.city.name}, sunrise is at ${sr} and sunset is at ${ss} (local time).`;
    }
  }

  if (q.includes('humid') || q.includes('muggy') || q.includes('dew')) {
    const dewSpread = current.temperature - current.dewPoint;
    return `Humidity is currently ${Math.round(current.humidity)}% with a dew point of ${formatTemp(current.dewPoint, units.temperature)} (spread: ${dewSpread.toFixed(1)}°C). ${dewSpread <= 2.5 ? 'Air is nearly saturated — expect mist or fog.' : current.humidity >= 70 ? 'Feels noticeably humid.' : 'Comfortably balanced moisture levels.'}`;
  }

  if (q.includes('fog') || q.includes('mist') || q.includes('visib') || q.includes('drive') || q.includes('travel')) {
    const visKm = (current.visibility / 1000).toFixed(1);
    return `Current visibility is ${visKm} km. ${current.visibility < 4000 || report.fogRiskNote ? 'Fog or haze may reduce visibility — allow extra travel time.' : 'Roads and skies look clear for normal travel.'}`;
  }

  if (q.includes('hot') || q.includes('cold') || q.includes('temp') || q.includes('weather') || q.includes('now') || q.includes('today')) {
    return `${report.summary} Currently feels like ${formatTemp(current.apparentTemperature, units.temperature)} with ${Math.round(current.humidity)}% humidity.`;
  }

  if (q.includes('accurate') || q.includes('model') || q.includes('confidence') || q.includes('ecmwf') || q.includes('gfs')) {
    if (forecast.consensus) {
      return `Forecast confidence is ${report.confidencePct}% (${report.confidence}), computed by comparing ${forecast.consensus.models.map((m) => m.label).join(', ')} with a temperature spread of ±${forecast.consensus.tempSpreadC.toFixed(1)}°C.`;
    }
    return `Current confidence is ${report.confidencePct}% (${report.confidence}) based on live pressure stability and precipitation volatility.`;
  }

  return `${report.summary} Best outdoor window: ${report.bestWindow}. Outfit tip: ${report.outfitAdvice}`;
}
