import { useMemo } from 'react';
import { Camera, Moon, Sparkles, Sunrise, Sunset } from 'lucide-react';
import type { WeatherForecast } from '../types/weather';
import { getGoldenHours, getMoonPhase, getStargazingRating } from '../lib/celestial';

interface CelestialCardProps {
  forecast: WeatherForecast;
}

function MoonVisual({ phase }: { phase: number }) {
  // Approximate terminator x-radius for clean visual phase representation
  const isWaxing = phase <= 0.5;
  const k = Math.cos(phase * Math.PI * 2); // 1 (new) -> 0 (quarter) -> -1 (full)
  const r = 24;
  const rx = Math.abs(k) * r;
  const sweepDark = k > 0 ? (isWaxing ? 1 : 0) : isWaxing ? 0 : 1;
  const litHalf = isWaxing
    ? `M 32 ${32 - r} A ${r} ${r} 0 0 1 32 ${32 + r}`
    : `M 32 ${32 - r} A ${r} ${r} 0 0 0 32 ${32 + r}`;

  const d = `${litHalf} A ${rx.toFixed(2)} ${r} 0 0 ${sweepDark} 32 ${32 - r} Z`;

  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 drop-shadow-[0_0_12px_rgba(224,231,255,0.28)]">
      <circle cx="32" cy="32" r={r} fill="rgba(15,23,42,0.85)" stroke="rgba(226,232,240,0.25)" strokeWidth="1.2" />
      <path d={d} fill="#e2e8f0" />
    </svg>
  );
}

export function CelestialCard({ forecast }: CelestialCardProps) {
  const today = forecast.daily[0];
  const moon = useMemo(() => getMoonPhase(), []);
  const golden = useMemo(
    () => getGoldenHours(today?.sunrise, today?.sunset),
    [today?.sunrise, today?.sunset],
  );
  const stargazing = useMemo(
    () => getStargazingRating(forecast.current.cloudCover, moon.illuminationPct),
    [forecast.current.cloudCover, moon.illuminationPct],
  );

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-400/20 border border-indigo-300/30">
            <Moon className="h-4.5 w-4.5 text-indigo-200" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Golden Hour &amp; Moon Phase</h2>
            <p className="text-xs text-white/60">
              Daylight {golden.daylightLabel} · live lunar &amp; photography guide
            </p>
          </div>
        </div>

        <div className="glass-chip flex items-center gap-1.5 rounded-full px-3 py-1 text-xs">
          <Sparkles className="h-3.5 w-3.5 text-indigo-200" />
          <span className="text-white/65">Stargazing:</span>
          <span className={`font-semibold ${stargazing.tone}`}>{stargazing.label}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Moon Phase */}
        <div className="flex items-center gap-3.5 rounded-2xl bg-white/5 border border-white/10 p-3.5">
          <MoonVisual phase={moon.phase} />
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-white/55">Moon Phase</div>
            <div className="mt-0.5 text-sm font-bold text-white">{moon.name}</div>
            <div className="mt-0.5 text-xs text-white/65 tabular-nums">
              {moon.illuminationPct}% illuminated
              {moon.daysToFull > 0 ? ` · Full in ${moon.daysToFull}d` : ' · Tonight!'}
            </div>
          </div>
        </div>

        {/* Morning Golden Hour */}
        <div className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/18 border border-amber-300/25">
            <Sunrise className="h-5 w-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-white/55">
              <Camera className="h-3 w-3 text-amber-300" />
              Morning Golden Hour
            </div>
            <div className="mt-1 text-sm font-semibold text-white tabular-nums">
              {golden.morningStart} – {golden.morningEnd}
            </div>
            <div className="mt-0.5 text-[11px] text-white/60">Soft warm sunrise light</div>
          </div>
        </div>

        {/* Evening Golden Hour */}
        <div className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-400/18 border border-orange-300/25">
            <Sunset className="h-5 w-5 text-orange-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-white/55">
              <Camera className="h-3 w-3 text-orange-300" />
              Evening Golden Hour
            </div>
            <div className="mt-1 text-sm font-semibold text-white tabular-nums">
              {golden.eveningStart} – {golden.eveningEnd}
            </div>
            <div className="mt-0.5 text-[11px] text-white/60">Best sunset photo window</div>
          </div>
        </div>
      </div>
    </section>
  );
}
