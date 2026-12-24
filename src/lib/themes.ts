import type { ThemeMode } from '../types/weather';

export interface ThemeDefinition {
  id: ThemeMode;
  label: string;
  description: string;
  gradient: string;
  swatch: string;
  isLight?: boolean;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'dusk',
    label: 'Dusk',
    description: 'Calm twilight slate',
    gradient: 'from-[#0c1424] via-[#131f35] to-[#0a101d]',
    swatch: 'from-slate-600 via-indigo-900 to-slate-950',
  },
  {
    id: 'auto',
    label: 'Auto',
    description: 'Matches live weather',
    gradient: '',
    swatch: 'from-sky-400 via-indigo-500 to-slate-900',
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Deep midnight slate',
    gradient: 'from-zinc-950 via-slate-950 to-neutral-900',
    swatch: 'from-zinc-800 via-slate-900 to-black',
  },
  {
    id: 'warm',
    label: 'Warm',
    description: 'Soft sand & dusk amber',
    gradient: 'from-[#2c211b] via-[#231915] to-[#14100e]',
    swatch: 'from-amber-300 via-stone-600 to-stone-900',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Crisp coastal teal',
    gradient: 'from-cyan-800 via-teal-900 to-slate-950',
    swatch: 'from-cyan-400 via-teal-600 to-blue-900',
  },
  {
    id: 'forest',
    label: 'Forest',
    description: 'Calm emerald pine',
    gradient: 'from-emerald-900 via-teal-950 to-stone-950',
    swatch: 'from-emerald-400 via-green-700 to-teal-950',
  },
  {
    id: 'light',
    label: 'Light',
    description: 'Airy frosted daylight',
    gradient: 'from-sky-100 via-blue-50 to-amber-50',
    swatch: 'from-sky-200 via-white to-amber-200',
    isLight: true,
  },
];

export function getThemeDefinition(mode: ThemeMode): ThemeDefinition {
  return THEMES.find((t) => t.id === mode) ?? THEMES[0];
}
