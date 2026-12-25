import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import type { ThemeMode } from '../types/weather';
import { THEMES, getThemeDefinition } from '../lib/themes';

interface ThemeToggleProps {
  theme: ThemeMode;
  onChange: (mode: ThemeMode) => void;
}

export function ThemeToggle({ theme, onChange }: ThemeToggleProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const current = getThemeDefinition(theme);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Choose color theme"
        aria-expanded={open}
        className="glass-panel flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold hover:border-white/25 transition-colors cursor-pointer"
      >
        <span
          className={`h-3.5 w-3.5 rounded-full bg-gradient-to-br ${current.swatch} ring-1 ring-white/40`}
        />
        <span className="hidden sm:inline">{current.label}</span>
        <Palette className="h-3.5 w-3.5 opacity-75 sm:hidden" />
      </button>

      {open && (
        <div
          className="theme-popover glass-panel absolute right-0 top-full z-50 mt-2 w-64 max-h-96 overflow-y-auto no-scrollbar rounded-2xl p-2 shadow-2xl"
          role="menu"
        >
          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider opacity-60">
            Appearance
          </div>
          <div className="mt-1 flex flex-col gap-1">
            {THEMES.map((t) => {
              const active = t.id === theme;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    onChange(t.id);
                    setOpen(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    active ? 'theme-item-active' : 'theme-item-idle'
                  }`}
                >
                  <span
                    className={`h-5 w-5 shrink-0 rounded-full bg-gradient-to-br ${t.swatch} ring-1 ring-black/15 shadow-sm`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{t.label}</div>
                    <div className="text-[11px] opacity-65 truncate">{t.description}</div>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0 text-sky-400" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
