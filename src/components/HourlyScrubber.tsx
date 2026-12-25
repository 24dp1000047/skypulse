import { useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Droplet, RotateCcw, Sunset } from 'lucide-react';
import type { HourlyPoint, Units } from '../types/weather';
import { convertTemp, formatHourLabel, formatShortClock, formatTemp } from '../lib/units';
import { getWmoInfo } from '../lib/wmo';
import { WeatherIcon } from './WeatherIcon';

interface HourlyScrubberProps {
  hourly: HourlyPoint[];
  selectedIndex: number | null;
  units: Units;
  isLight?: boolean;
  sunsetIso?: string;
  onSelectIndex: (index: number | null) => void;
}

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function HourlyScrubber({
  hourly,
  selectedIndex,
  units,
  isLight = false,
  sunsetIso,
  onSelectIndex,
}: HourlyScrubberProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const visibleHours = hourly.slice(0, 16);
  const colW = 78;
  const chartW = Math.max(620, visibleHours.length * colW);
  const chartH = 140;
  const padTop = 26;
  const padBottom = 18;
  const innerH = chartH - padTop - padBottom;

  const { points, linePath, areaPath, rainColumns } = useMemo(() => {
    if (visibleHours.length === 0) {
      return { points: [], linePath: '', areaPath: '', rainColumns: [] };
    }
    const temps = visibleHours.map((h) => convertTemp(h.temperature, units.temperature));
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    const range = Math.max(3, maxT - minT);

    const pts = visibleHours.map((h, i) => {
      const x = i * colW + colW / 2;
      const t = convertTemp(h.temperature, units.temperature);
      const y = padTop + (1 - (t - minT) / range) * (innerH * 0.72) + innerH * 0.08;
      return { x, y, h, i };
    });

    const line = buildSmoothPath(pts);
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${chartH} L ${pts[0].x.toFixed(1)} ${chartH} Z`;

    // Build contiguous rain zone columns where rain probability >= 35% or precip > 0.1 mm
    const cols = pts
      .filter((p) => p.h.precipitationProbability >= 35 || p.h.precipitation >= 0.1)
      .map((p) => ({
        i: p.i,
        x: p.i * colW,
        prob: p.h.precipitationProbability,
        intensity: p.h.precipitationProbability >= 70 ? 'heavy' : 'light',
      }));

    return { points: pts, linePath: line, areaPath: area, rainColumns: cols };
  }, [visibleHours, units.temperature, innerH]);

  const updateIndexFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || visibleHours.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * chartW;
    const idx = Math.max(0, Math.min(visibleHours.length - 1, Math.floor(relX / colW)));
    onSelectIndex(idx === 0 ? null : idx);
  };

  const scrollByAmount = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const activeIdx = selectedIndex ?? 0;
  const activePoint = points[Math.min(activeIdx, Math.max(0, points.length - 1))];

  return (
    <section className="glass-panel rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">24-Hour Timeline</h2>
          <p className="text-xs text-white/60">
            Animated rain zones &amp; smooth temperature curve — tap or drag any hour
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedIndex !== null && (
            <button
              type="button"
              onClick={() => onSelectIndex(null)}
              className="glass-chip flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-sky-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Live
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollByAmount(-colW * 3)}
            aria-label="Scroll earlier"
            className="glass-chip flex h-7 w-7 items-center justify-center rounded-full text-white/80 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(colW * 3)}
            aria-label="Scroll later"
            className="glass-chip flex h-7 w-7 items-center justify-center rounded-full text-white/80 hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable combined timeline */}
      <div ref={scrollRef} className="no-scrollbar mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/35">
        <div style={{ width: `${chartW}px` }} className="relative">
          {/* Top Hour Headers */}
          <div className="flex border-b border-white/10">
            {visibleHours.map((h, i) => {
              const info = getWmoInfo(h.weatherCode, h.isDay);
              const isSelected = activeIdx === i;
              return (
                <button
                  key={h.time}
                  type="button"
                  onClick={() => onSelectIndex(i === 0 ? null : i)}
                  style={{ width: `${colW}px` }}
                  className={`flex shrink-0 flex-col items-center gap-1 border-r border-white/6 py-2.5 text-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-400/18 text-white'
                      : 'text-white/80 hover:bg-white/6'
                  }`}
                >
                  <span className={`text-[11px] ${i === 0 || isSelected ? 'font-bold text-white' : 'font-medium text-white/65'}`}>
                    {i === 0 ? 'Now' : formatHourLabel(h.time)}
                  </span>
                  <WeatherIcon name={info.icon} className="h-5 w-5" />
                  <span className="text-xs font-bold tabular-nums">
                    {formatTemp(h.temperature, units.temperature)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Animated rain zone overlays + smooth temperature curve */}
          <div className="relative" style={{ height: `${chartH}px` }}>
            {/* Vertical translucent rain columns with animated falling streaks */}
            {rainColumns.map((col) => {
              const opacityClass =
                col.intensity === 'heavy'
                  ? 'from-sky-400/5 via-cyan-400/28 to-sky-500/18'
                  : 'from-sky-400/4 via-cyan-400/16 to-sky-500/10';
              const dropCount = col.intensity === 'heavy' ? 6 : 3;
              return (
                <div
                  key={`rain-${col.i}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 overflow-hidden bg-gradient-to-b ${opacityClass}`}
                  style={{ left: `${col.x}px`, width: `${colW}px` }}
                >
                  {Array.from({ length: dropCount }).map((_, dIdx) => {
                    const leftPct = 14 + ((dIdx * 23 + col.i * 11) % 72);
                    const duration = col.intensity === 'heavy' ? 0.9 + (dIdx % 3) * 0.22 : 1.25 + (dIdx % 3) * 0.28;
                    const delay = ((dIdx * 0.37 + col.i * 0.19) % 1.4).toFixed(2);
                    const streakH = col.intensity === 'heavy' ? 18 : 13;
                    return (
                      <span
                        key={dIdx}
                        className="rain-streak absolute top-0 w-[1.5px] rounded-full bg-gradient-to-b from-transparent via-sky-200 to-cyan-100"
                        style={{
                          left: `${leftPct}%`,
                          height: `${streakH}px`,
                          animationDuration: `${duration}s`,
                          animationDelay: `${delay}s`,
                        }}
                      />
                    );
                  })}
                </div>
              );
            })}

            {/* Subtle vertical hour gridlines */}
            <div className="pointer-events-none absolute inset-0 flex">
              {visibleHours.map((h) => (
                <div
                  key={`grid-${h.time}`}
                  style={{ width: `${colW}px` }}
                  className="shrink-0 border-r border-white/6"
                />
              ))}
            </div>

            {/* Interactive SVG smooth temperature wave */}
            <svg
              ref={svgRef}
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="relative z-10 h-full w-full touch-none select-none cursor-ew-resize"
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateIndexFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) {
                  updateIndexFromClientX(e.clientX);
                }
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
            >
              <defs>
                <linearGradient id="tempEmeraldArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={isLight ? '#0ea5e9' : '#4ade80'} stopOpacity="0.48" />
                  <stop offset="55%" stopColor={isLight ? '#0284c7' : '#22c55e'} stopOpacity="0.24" />
                  <stop offset="100%" stopColor={isLight ? '#0369a1' : '#0f766e'} stopOpacity="0.06" />
                </linearGradient>
                <linearGradient id="tempLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={isLight ? '#0284c7' : '#86efac'} />
                  <stop offset="50%" stopColor={isLight ? '#0369a1' : '#c4b5fd'} />
                  <stop offset="100%" stopColor={isLight ? '#0284c7' : '#93c5fd'} />
                </linearGradient>
              </defs>

              {areaPath && <path d={areaPath} fill="url(#tempEmeraldArea)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#tempLineGrad)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {/* Active scrubbed point */}
              {activePoint && (
                <g>
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={0}
                    y2={chartH}
                    stroke="rgba(255,255,255,0.4)"
                    strokeWidth="1.2"
                    strokeDasharray="3 4"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r={6}
                    fill="#38bdf8"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                </g>
              )}
            </svg>

            {/* Sunset badge overlaid neatly inside the chart corner */}
            {sunsetIso && (
              <div className="pointer-events-none absolute bottom-2 right-3 z-20 flex items-center gap-1.5 rounded-full bg-slate-950/65 border border-white/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200 backdrop-blur-sm tabular-nums">
                <Sunset className="h-3.5 w-3.5 text-orange-300" />
                {formatShortClock(sunsetIso)}
              </div>
            )}
          </div>

          {/* Bottom rain probability pill bar */}
          <div className="flex items-center border-t border-white/10 bg-slate-900/55 py-1.5">
            {visibleHours.map((h, i) => {
              const prob = Math.round(h.precipitationProbability);
              const isHigh = prob >= 50;
              return (
                <button
                  key={`prob-${h.time}`}
                  type="button"
                  onClick={() => onSelectIndex(i === 0 ? null : i)}
                  style={{ width: `${colW}px` }}
                  className="flex shrink-0 items-center justify-center gap-1 text-[11px] tabular-nums cursor-pointer hover:opacity-100"
                >
                  <Droplet
                    className={`h-3 w-3 ${
                      isHigh
                        ? 'fill-sky-300 text-sky-300'
                        : prob >= 20
                          ? 'fill-sky-300/60 text-sky-300/70'
                          : 'text-white/30'
                    }`}
                  />
                  <span
                    className={`font-semibold ${
                      isHigh ? 'text-sky-200' : prob >= 20 ? 'text-white/80' : 'text-white/40'
                    }`}
                  >
                    {prob}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
