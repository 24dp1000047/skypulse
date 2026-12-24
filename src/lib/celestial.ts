export interface MoonPhaseInfo {
  phase: number; // 0 to 1 (0 = New, 0.5 = Full)
  name: string;
  illuminationPct: number;
  daysToFull: number;
}

export interface GoldenHourInfo {
  morningStart: string;
  morningEnd: string;
  eveningStart: string;
  eveningEnd: string;
  daylightLabel: string;
}

// Synodic month length in days
const SYNODIC_MONTH = 29.530588853;
// Known New Moon reference (Jan 6, 2000 18:14 UTC)
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export function getMoonPhase(date: Date = new Date()): MoonPhaseInfo {
  const daysSince = (date.getTime() - KNOWN_NEW_MOON_MS) / 86400000;
  const phase = ((daysSince % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH / SYNODIC_MONTH;
  const illuminationPct = Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * 100);

  let name = 'New Moon';
  if (phase < 0.03 || phase > 0.97) name = 'New Moon';
  else if (phase < 0.22) name = 'Waxing Crescent';
  else if (phase < 0.28) name = 'First Quarter';
  else if (phase < 0.47) name = 'Waxing Gibbous';
  else if (phase < 0.53) name = 'Full Moon';
  else if (phase < 0.72) name = 'Waning Gibbous';
  else if (phase < 0.78) name = 'Last Quarter';
  else name = 'Waning Crescent';

  const daysUntilFullPhase = phase <= 0.5 ? 0.5 - phase : 1.5 - phase;
  const daysToFull = Math.round(daysUntilFullPhase * SYNODIC_MONTH);

  return { phase, name, illuminationPct, daysToFull };
}

function addMinutesToClock(isoTime: string, deltaMin: number): string {
  const timePart = isoTime.split('T')[1];
  if (!timePart) return '--:--';
  const [hStr, mStr] = timePart.split(':');
  const total = Number(hStr) * 60 + Number(mStr) + deltaMin;
  const wrapped = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getGoldenHours(sunriseIso?: string, sunsetIso?: string): GoldenHourInfo {
  if (!sunriseIso || !sunsetIso) {
    return {
      morningStart: '--',
      morningEnd: '--',
      eveningStart: '--',
      eveningEnd: '--',
      daylightLabel: '--',
    };
  }

  const parseMin = (iso: string) => {
    const part = iso.split('T')[1];
    if (!part) return 0;
    const [h, m] = part.split(':').map(Number);
    return h * 60 + m;
  };
  const daylightMin = Math.max(0, parseMin(sunsetIso) - parseMin(sunriseIso));
  const dlH = Math.floor(daylightMin / 60);
  const dlM = daylightMin % 60;

  return {
    morningStart: addMinutesToClock(sunriseIso, 0),
    morningEnd: addMinutesToClock(sunriseIso, 45),
    eveningStart: addMinutesToClock(sunsetIso, -45),
    eveningEnd: addMinutesToClock(sunsetIso, 0),
    daylightLabel: `${dlH}h ${dlM}m`,
  };
}

export function getStargazingRating(cloudCoverPct: number, illuminationPct: number): {
  label: string;
  tone: string;
} {
  const score = 100 - cloudCoverPct * 0.75 - illuminationPct * 0.25;
  if (score >= 72) return { label: 'Excellent', tone: 'text-emerald-300' };
  if (score >= 52) return { label: 'Good', tone: 'text-sky-300' };
  if (score >= 32) return { label: 'Fair', tone: 'text-amber-300' };
  return { label: 'Cloudy', tone: 'text-white/60' };
}
