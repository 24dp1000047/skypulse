import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  Shirt,
  Sparkles,
  Trash2,
  TrendingUp,
  Umbrella,
} from 'lucide-react';
import type { Units, WeatherForecast } from '../types/weather';
import { answerWeatherQuestion, buildAiPrediction } from '../lib/aiPredictor';
import { formatHourLabel, formatSpeed, formatTemp } from '../lib/units';
import { getWmoInfo } from '../lib/wmo';

interface AiWeatherAssistantProps {
  forecast: WeatherForecast;
  units: Units;
}

interface ChatMessage {
  id: string;
  question: string;
  answer: string;
  source: 'skypulse' | 'local';
}

const QUICK_PROMPTS = [
  'When exactly will rain start?',
  'Should I carry an umbrella?',
  'Best time for a run?',
  'What should I wear?',
  'How is the air quality?',
  'Compare ECMWF vs GFS',
];

function buildWeatherContext(forecast: WeatherForecast, units: Units): string {
  const { current, hourly, daily, airQuality, consensus, city } = forecast;
  const hourlyLines = hourly
    .slice(0, 18)
    .map(
      (h) =>
        `${formatHourLabel(h.time)}: ${formatTemp(h.temperature, units.temperature)}, feels ${formatTemp(h.apparentTemperature, units.temperature)}, ${getWmoInfo(h.weatherCode, h.isDay).shortLabel}, rain ${h.precipitationProbability}% (${h.precipitation.toFixed(1)}mm), wind ${formatSpeed(h.windSpeed, units.speed)}, UV ${h.uvIndex.toFixed(1)}`,
    )
    .join('\n');

  const dailyLines = daily
    .map(
      (d) =>
        `${d.date}: high ${formatTemp(d.tempMax, units.temperature)}, low ${formatTemp(d.tempMin, units.temperature)}, ${getWmoInfo(d.weatherCode, true).shortLabel}, rain ${d.precipitationProbabilityMax}% (${d.precipitationSum.toFixed(1)}mm), max wind ${formatSpeed(d.windSpeedMax, units.speed)}, sunrise ${d.sunrise.split('T')[1] ?? ''}, sunset ${d.sunset.split('T')[1] ?? ''}`,
    )
    .join('\n');

  const consensusLine = consensus
    ? `Models: ${consensus.models.map((m) => `${m.label} (max ${formatTemp(m.tempMax, units.temperature)}, rain ${m.rainProbMax}%)`).join(', ')}. Agreement: ${consensus.agreementPct}%, spread ±${consensus.tempSpreadC.toFixed(1)}°C.`
    : 'Multi-model consensus unavailable.';

  const aqiLine = airQuality
    ? `US AQI ${Math.round(airQuality.usAqi)}, PM2.5 ${airQuality.pm25.toFixed(1)}, PM10 ${airQuality.pm10.toFixed(1)}, O3 ${airQuality.ozone.toFixed(1)}`
    : 'AQI unavailable';

  return [
    `City: ${city.name}, ${city.region ?? ''} ${city.country ?? ''} (${city.lat.toFixed(2)}, ${city.lon.toFixed(2)})`,
    `Current (${current.time}): ${formatTemp(current.temperature, units.temperature)}, feels ${formatTemp(current.apparentTemperature, units.temperature)}, ${getWmoInfo(current.weatherCode, current.isDay).label}, humidity ${Math.round(current.humidity)}%, dew point ${formatTemp(current.dewPoint, units.temperature)}, pressure ${Math.round(current.pressure)} hPa, wind ${formatSpeed(current.windSpeed, units.speed)} (gusts ${formatSpeed(current.windGusts, units.speed)}), visibility ${(current.visibility / 1000).toFixed(1)} km, UV ${current.uvIndex.toFixed(1)}`,
    `Air Quality: ${aqiLine}`,
    `Ensemble: ${consensusLine}`,
    `Next 18 Hours:\n${hourlyLines}`,
    `7-Day Outlook:\n${dailyLines}`,
  ].join('\n');
}

export function AiWeatherAssistant({ forecast, units }: AiWeatherAssistantProps) {
  const report = useMemo(() => buildAiPrediction(forecast, units), [forecast, units]);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Reset conversation when switching cities
  useEffect(() => {
    abortRef.current?.abort();
    setMessages([]);
    setQuestion('');
    setThinking(false);
  }, [forecast.city.id]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0 || thinking) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, thinking]);

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setQuestion('');
    setThinking(true);

    try {
      const context = buildWeatherContext(forecast, units);
      const apiBase = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? '';
      const res = await fetch(`${apiBase}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed, context }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as { answer?: string };
      if (!data.answer) {
        throw new Error('Empty AI answer');
      }

      if (!controller.signal.aborted) {
        setMessages((prev) => [
          ...prev.slice(-5),
          {
            id: `${Date.now()}-${Math.random()}`,
            question: trimmed,
            answer: data.answer!.replace(/\*\*/g, ''),
            source: 'skypulse',
          },
        ]);
      }
    } catch {
      if (controller.signal.aborted) return;
      const fallback = answerWeatherQuestion(trimmed, forecast, report, units).replace(/\*\*/g, '');
      setMessages((prev) => [
        ...prev.slice(-5),
        {
          id: `${Date.now()}-${Math.random()}`,
          question: trimmed,
          answer: fallback,
          source: 'local',
        },
      ]);
    } finally {
      if (!controller.signal.aborted) {
        setThinking(false);
      }
    }
  };

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-400/20 border border-sky-300/30">
            <Sparkles className="h-4.5 w-4.5 text-sky-300" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">SkyPulse AI Forecast</h2>
            <p className="text-xs text-white/60">
              Live SkyPulse AI + multi-model ensemble · {report.confidencePct}% {report.confidence}{' '}
              confidence
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-chip rounded-2xl px-3 py-1.5 text-xs">
            <span className="text-white/60">Comfort </span>
            <span className="font-bold text-white tabular-nums">{report.comfortScore}/100</span>
          </div>
        </div>
      </div>

      {/* Natural-language summary */}
      <p className="mt-4 rounded-2xl bg-white/6 border border-white/10 p-4 text-sm leading-relaxed text-white/90">
        {report.summary}
        {report.fogRiskNote ? ` ${report.fogRiskNote}.` : ''}
      </p>

      {/* Multi-model consensus bar (ECMWF + GFS + ICON) */}
      {forecast.consensus && forecast.consensus.models.length >= 2 && (
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              Multi-Model Consensus ({forecast.consensus.models.length} global models)
            </span>
            <span className="text-white/65 tabular-nums">
              {forecast.consensus.agreementPct}% agreement · ±
              {forecast.consensus.tempSpreadC.toFixed(1)}°C spread
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {forecast.consensus.models.map((m) => (
              <div
                key={m.id}
                className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2 text-center"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                  {m.label}
                </div>
                <div className="mt-0.5 text-sm font-bold text-white tabular-nums">
                  {formatTemp(m.tempMax, units.temperature)}
                </div>
                <div className="text-[10px] text-white/60 tabular-nums">
                  {m.rainProbMax}% rain
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prediction metrics */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-amber-400/18 via-orange-400/10 to-amber-500/8 border border-amber-300/35 p-3.5 shadow-sm shadow-amber-950/25 ring-1 ring-amber-300/15">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
            <Shirt className="h-3.5 w-3.5 text-amber-300" />
            Outfit Prediction
          </div>
          <div className="mt-2 text-xs font-medium leading-relaxed text-white/95">
            {report.outfitAdvice}
          </div>
        </div>

        <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
          <div className="flex items-center justify-between text-xs text-white/60">
            <span className="flex items-center gap-1.5">
              <Umbrella className="h-3.5 w-3.5 text-sky-300" />
              Rain Risk (12h)
            </span>
            <span className="font-semibold text-white tabular-nums">{report.rainRiskScore}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all duration-500"
              style={{ width: `${Math.max(4, report.rainRiskScore)}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-white/60">{report.rainRiskLabel} likelihood</div>
        </div>

        <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-white/60">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
            Best Outdoor Window
          </div>
          <div className="mt-2 text-sm font-semibold text-white">{report.bestWindow}</div>
          <div className="mt-1 text-[11px] text-white/60">
            Lowest rain, mild temp &amp; light breeze
          </div>
        </div>
      </div>

      {/* Chat answers rendered ABOVE the input */}
      {(messages.length > 0 || thinking) && (
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              AI Answers
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="flex items-center gap-1 text-[11px] text-white/55 hover:text-white cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          {messages.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-sky-300/25 bg-sky-400/12 p-3.5 text-xs sm:text-sm text-white/95"
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-sky-300">You: {m.question}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    m.source === 'skypulse'
                      ? 'bg-emerald-400/20 text-emerald-200'
                      : 'bg-amber-400/20 text-amber-200'
                  }`}
                >
                  {m.source === 'skypulse' ? 'SkyPulse AI' : 'Offline fallback'}
                </span>
              </div>
              <p className="leading-relaxed">{m.answer}</p>
            </div>
          ))}

          {thinking && (
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-white/70">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
              Asking SkyPulse AI using live multi-model forecast…
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {/* Quick ask chips */}
      <div className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-1">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => void ask(prompt)}
            disabled={thinking}
            className="glass-chip shrink-0 rounded-full px-3 py-1.5 text-xs text-white/85 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Ask anything bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="mt-3 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500/16 to-indigo-500/16 border border-sky-300/40 px-3.5 py-2.5 shadow-md shadow-sky-950/30 ring-1 ring-sky-300/15 focus-within:border-sky-300/75 focus-within:ring-2 focus-within:ring-sky-400/25 transition-all"
      >
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-400/25">
          <Bot className="h-3.5 w-3.5 text-sky-200" />
        </div>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask SkyPulse AI anything about the live weather…"
          aria-label="Ask SkyPulse AI about the weather"
          className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-sky-100/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={thinking}
          aria-label="Send question"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-sm shadow-sky-500/25 hover:from-sky-400 hover:to-indigo-400 disabled:opacity-50 transition-all cursor-pointer"
        >
          {thinking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        </button>
      </form>
    </section>
  );
}
