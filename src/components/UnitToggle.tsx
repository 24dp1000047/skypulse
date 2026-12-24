import type { Units } from '../types/weather';

interface UnitToggleProps {
  units: Units;
  onToggleTemp: () => void;
}

export function UnitToggle({ units, onToggleTemp }: UnitToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggleTemp}
      aria-label="Toggle temperature and speed units"
      className="glass-panel flex items-center gap-1 rounded-2xl p-1 text-xs font-semibold cursor-pointer hover:border-white/25 transition-colors"
    >
      <span
        className={`rounded-xl px-2.5 py-1.5 transition-colors ${
          units.temperature === 'c' ? 'bg-white text-slate-950' : 'text-white/70'
        }`}
      >
        °C
      </span>
      <span
        className={`rounded-xl px-2.5 py-1.5 transition-colors ${
          units.temperature === 'f' ? 'bg-white text-slate-950' : 'text-white/70'
        }`}
      >
        °F
      </span>
    </button>
  );
}
