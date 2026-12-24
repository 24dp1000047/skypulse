import { useEffect, useRef, useState } from 'react';
import { Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import type { City } from '../types/weather';
import { searchCities } from '../lib/api';

interface SearchBarProps {
  onSelectCity: (city: City) => void;
  onDetectLocation: () => void;
  detecting: boolean;
}

export function SearchBar({ onSelectCity, onDetectLocation, detecting }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<City[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setOpen(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const items = await searchCities(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(items);
          setActiveIndex(items.length > 0 ? 0 : -1);
          setOpen(true);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const choose = (city: City) => {
    onSelectCity(city);
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      choose(results[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md">
      <div className="glass-panel flex items-center gap-2 rounded-2xl px-3 py-2 focus-within:border-sky-300/60 transition-colors">
        <Search className="h-4 w-4 shrink-0 text-white/60" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search any city..."
          aria-label="Search city"
          className="w-full bg-transparent text-sm text-white placeholder:text-white/50 focus:outline-none"
        />
        {loading && <Loader2 className="h-4 w-4 animate-spin text-sky-300 shrink-0" />}
        {query && !loading && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
            }}
            aria-label="Clear search"
            className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onDetectLocation}
          disabled={detecting}
          title="Detect my location"
          aria-label="Detect my location"
          className="ml-0.5 flex items-center gap-1 rounded-xl bg-sky-400/20 px-2.5 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-400/30 disabled:opacity-60 transition-colors cursor-pointer shrink-0"
        >
          {detecting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LocateFixed className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">Locate</span>
        </button>
      </div>

      {open && (
        <div className="glass-panel absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl bg-slate-900/90 shadow-2xl">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-white/60">No matching cities found.</div>
          ) : (
            <ul role="listbox">
              {results.map((city, idx) => (
                <li key={city.id}>
                  <button
                    type="button"
                    onClick={() => choose(city)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                      idx === activeIndex ? 'bg-sky-400/20 text-white' : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <MapPin className="h-4 w-4 shrink-0 text-sky-300" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{city.name}</div>
                      <div className="truncate text-xs text-white/55">
                        {[city.region, city.country].filter(Boolean).join(', ')}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
