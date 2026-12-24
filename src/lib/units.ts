import type { Units } from '../types/weather';

export function convertTemp(tempC: number, unit: Units['temperature']): number {
  return unit === 'f' ? (tempC * 9) / 5 + 32 : tempC;
}

export function formatTemp(tempC: number, unit: Units['temperature']): string {
  return `${Math.round(convertTemp(tempC, unit))}°`;
}

export function formatSpeed(kmh: number, unit: Units['speed']): string {
  if (unit === 'mph') {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function formatPressure(hpa: number, unit: Units['pressure']): string {
  if (unit === 'inhg') {
    return `${(hpa * 0.02953).toFixed(2)} inHg`;
  }
  return `${Math.round(hpa)} hPa`;
}

export function formatVisibility(meters: number, speedUnit: Units['speed']): string {
  if (speedUnit === 'mph') {
    const miles = meters / 1609.34;
    return `${miles >= 10 ? Math.round(miles) : miles.toFixed(1)} mi`;
  }
  const km = meters / 1000;
  return `${km >= 10 ? Math.round(km) : km.toFixed(1)} km`;
}

export function getCompassLabel(deg: number): string {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((deg % 360) + 360) % 360;
  return directions[Math.round(normalized / 45) % 8];
}

export function getAqiMeta(aqi: number): { label: string; color: string; stroke: string } {
  if (aqi <= 50) return { label: 'Good', color: 'text-emerald-300', stroke: '#34d399' };
  if (aqi <= 100) return { label: 'Moderate', color: 'text-amber-300', stroke: '#fbbf24' };
  if (aqi <= 150) return { label: 'Sensitive', color: 'text-orange-300', stroke: '#fb923c' };
  if (aqi <= 200) return { label: 'Unhealthy', color: 'text-rose-300', stroke: '#fb7185' };
  return { label: 'Very Poor', color: 'text-purple-300', stroke: '#c084fc' };
}

export function getUvMeta(uv: number): { label: string; color: string } {
  if (uv < 3) return { label: 'Low', color: 'text-emerald-300' };
  if (uv < 6) return { label: 'Moderate', color: 'text-amber-300' };
  if (uv < 8) return { label: 'High', color: 'text-orange-300' };
  if (uv < 11) return { label: 'Very High', color: 'text-rose-300' };
  return { label: 'Extreme', color: 'text-purple-300' };
}

export function formatHourLabel(isoTime: string): string {
  const timePart = isoTime.split('T')[1];
  if (!timePart) return isoTime;
  const hour = Number.parseInt(timePart.split(':')[0], 10);
  if (Number.isNaN(hour)) return isoTime;
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

export function formatShortClock(isoTime: string): string {
  const timePart = isoTime.split('T')[1];
  if (!timePart) return isoTime;
  const [hStr, mStr] = timePart.split(':');
  const h = Number.parseInt(hStr, 10);
  const m = mStr ?? '00';
  if (Number.isNaN(h)) return isoTime;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${period}`;
}

export function formatDayLabel(dateIso: string, index: number): string {
  if (index === 0) return 'Today';
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}
