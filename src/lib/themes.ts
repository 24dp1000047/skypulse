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
    id: 'auto',
    label: 'Auto',
    description: 'Adapts to live sky & day/night',
    gradient: '',
    swatch: 'from-sky-300 via-blue-500 to-indigo-950',
  },
  {
    id: 'dusk',
    label: 'Dusk',
    description: 'Calm twilight slate',
    gradient: 'from-[#0c1424] via-[#131f35] to-[#0a101d]',
    swatch: 'from-slate-600 via-indigo-900 to-slate-950',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    description: 'Northern lights polar glow',
    gradient: 'from-[#071923] via-[#0c2d37] to-[#191538]',
    swatch: 'from-emerald-300 via-cyan-500 to-violet-800',
  },
  {
    id: 'crimson',
    label: 'Crimson',
    description: 'Velvet dusk & ember plum',
    gradient: 'from-[#28111c] via-[#1e0f1c] to-[#0d0912]',
    swatch: 'from-rose-400 via-fuchsia-800 to-slate-950',
  },
  {
    id: 'sakura',
    label: 'Sakura',
    description: 'Soft rose & lavender mist',
    gradient: 'from-[#2a1c2e] via-[#23192b] to-[#131120]',
    swatch: 'from-pink-300 via-purple-400 to-indigo-900',
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Deep midnight obsidian',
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
    gradient: 'from-cyan-900 via-teal-950 to-slate-950',
    swatch: 'from-cyan-400 via-teal-600 to-blue-900',
  },
  {
    id: 'forest',
    label: 'Forest',
    description: 'Calm emerald pine',
    gradient: 'from-emerald-950 via-teal-950 to-stone-950',
    swatch: 'from-emerald-400 via-green-700 to-teal-950',
  },
  {
    id: 'arctic',
    label: 'Arctic',
    description: 'Glacial ice daylight',
    gradient: 'from-sky-100 via-cyan-50 to-indigo-100',
    swatch: 'from-cyan-200 via-white to-indigo-200',
    isLight: true,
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
