import type { AtmospherePreset, WmoInfo } from '../types/weather';

const DAY_CODES: Record<number, Omit<WmoInfo, 'preset' | 'icon'> & { iconDay: WmoInfo['icon']; iconNight: WmoInfo['icon']; presetDay: AtmospherePreset; presetNight: AtmospherePreset }> = {
  0: { label: 'Clear sky', shortLabel: 'Clear', iconDay: 'sun', iconNight: 'moon', presetDay: 'clear-day', presetNight: 'clear-night' },
  1: { label: 'Mainly clear', shortLabel: 'Mostly clear', iconDay: 'cloud-sun', iconNight: 'cloud-moon', presetDay: 'clear-day', presetNight: 'clear-night' },
  2: { label: 'Partly cloudy', shortLabel: 'Partly cloudy', iconDay: 'cloud-sun', iconNight: 'cloud-moon', presetDay: 'partly-cloudy-day', presetNight: 'partly-cloudy-night' },
  3: { label: 'Overcast', shortLabel: 'Overcast', iconDay: 'cloud', iconNight: 'cloud', presetDay: 'overcast', presetNight: 'overcast' },
  45: { label: 'Foggy', shortLabel: 'Fog', iconDay: 'cloud-fog', iconNight: 'cloud-fog', presetDay: 'fog', presetNight: 'fog' },
  48: { label: 'Depositing rime fog', shortLabel: 'Rime fog', iconDay: 'cloud-fog', iconNight: 'cloud-fog', presetDay: 'fog', presetNight: 'fog' },
  51: { label: 'Light drizzle', shortLabel: 'Drizzle', iconDay: 'cloud-drizzle', iconNight: 'cloud-drizzle', presetDay: 'rain', presetNight: 'rain' },
  53: { label: 'Moderate drizzle', shortLabel: 'Drizzle', iconDay: 'cloud-drizzle', iconNight: 'cloud-drizzle', presetDay: 'rain', presetNight: 'rain' },
  55: { label: 'Dense drizzle', shortLabel: 'Heavy drizzle', iconDay: 'cloud-drizzle', iconNight: 'cloud-drizzle', presetDay: 'rain', presetNight: 'rain' },
  56: { label: 'Light freezing drizzle', shortLabel: 'Freezing drizzle', iconDay: 'cloud-drizzle', iconNight: 'cloud-drizzle', presetDay: 'snow', presetNight: 'snow' },
  57: { label: 'Dense freezing drizzle', shortLabel: 'Freezing drizzle', iconDay: 'cloud-drizzle', iconNight: 'cloud-drizzle', presetDay: 'snow', presetNight: 'snow' },
  61: { label: 'Slight rain', shortLabel: 'Light rain', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'rain', presetNight: 'rain' },
  63: { label: 'Moderate rain', shortLabel: 'Rain', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'rain', presetNight: 'rain' },
  65: { label: 'Heavy rain', shortLabel: 'Heavy rain', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'rain', presetNight: 'rain' },
  66: { label: 'Light freezing rain', shortLabel: 'Freezing rain', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'snow', presetNight: 'snow' },
  67: { label: 'Heavy freezing rain', shortLabel: 'Freezing rain', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'snow', presetNight: 'snow' },
  71: { label: 'Slight snow fall', shortLabel: 'Light snow', iconDay: 'cloud-snow', iconNight: 'cloud-snow', presetDay: 'snow', presetNight: 'snow' },
  73: { label: 'Moderate snow fall', shortLabel: 'Snow', iconDay: 'cloud-snow', iconNight: 'cloud-snow', presetDay: 'snow', presetNight: 'snow' },
  75: { label: 'Heavy snow fall', shortLabel: 'Heavy snow', iconDay: 'cloud-snow', iconNight: 'cloud-snow', presetDay: 'snow', presetNight: 'snow' },
  77: { label: 'Snow grains', shortLabel: 'Snow grains', iconDay: 'cloud-snow', iconNight: 'cloud-snow', presetDay: 'snow', presetNight: 'snow' },
  80: { label: 'Slight rain showers', shortLabel: 'Showers', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'rain', presetNight: 'rain' },
  81: { label: 'Moderate rain showers', shortLabel: 'Showers', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'rain', presetNight: 'rain' },
  82: { label: 'Violent rain showers', shortLabel: 'Downpour', iconDay: 'cloud-rain', iconNight: 'cloud-rain', presetDay: 'rain', presetNight: 'rain' },
  85: { label: 'Slight snow showers', shortLabel: 'Snow showers', iconDay: 'cloud-snow', iconNight: 'cloud-snow', presetDay: 'snow', presetNight: 'snow' },
  86: { label: 'Heavy snow showers', shortLabel: 'Snow showers', iconDay: 'cloud-snow', iconNight: 'cloud-snow', presetDay: 'snow', presetNight: 'snow' },
  95: { label: 'Thunderstorm', shortLabel: 'Thunderstorm', iconDay: 'cloud-lightning', iconNight: 'cloud-lightning', presetDay: 'thunderstorm', presetNight: 'thunderstorm' },
  96: { label: 'Thunderstorm with slight hail', shortLabel: 'Storm + hail', iconDay: 'cloud-lightning', iconNight: 'cloud-lightning', presetDay: 'thunderstorm', presetNight: 'thunderstorm' },
  99: { label: 'Thunderstorm with heavy hail', shortLabel: 'Severe storm', iconDay: 'cloud-lightning', iconNight: 'cloud-lightning', presetDay: 'thunderstorm', presetNight: 'thunderstorm' },
};

export function getWmoInfo(code: number, isDay = true): WmoInfo {
  const entry = DAY_CODES[code];
  if (!entry) {
    return {
      label: 'Variable conditions',
      shortLabel: 'Variable',
      icon: isDay ? 'cloud-sun' : 'cloud-moon',
      preset: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
    };
  }
  return {
    label: entry.label,
    shortLabel: entry.shortLabel,
    icon: isDay ? entry.iconDay : entry.iconNight,
    preset: isDay ? entry.presetDay : entry.presetNight,
  };
}

export function getAtmosphereGradient(preset: AtmospherePreset): string {
  switch (preset) {
    case 'clear-day':
      return 'from-[#1a4a7a] via-[#1f3b63] to-[#101c30]';
    case 'clear-night':
      return 'from-[#070b18] via-[#0e1630] to-[#0a1020]';
    case 'partly-cloudy-day':
      return 'from-[#28425e] via-[#1f2f45] to-[#111a28]';
    case 'partly-cloudy-night':
      return 'from-[#0b1020] via-[#141d31] to-[#0c1220]';
    case 'overcast':
      return 'from-[#252f3d] via-[#1b2330] to-[#111722]';
    case 'fog':
      return 'from-[#33404f] via-[#232e3b] to-[#141b24]';
    case 'rain':
      return 'from-[#162738] via-[#122030] to-[#0a121c]';
    case 'snow':
      return 'from-[#2d4057] via-[#1f2e42] to-[#121c29]';
    case 'thunderstorm':
      return 'from-[#0e101c] via-[#17192d] to-[#090b12]';
  }
}
