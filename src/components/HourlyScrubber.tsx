import { useMemo, useRef } from 'react';
import { CloudRain, RotateCcw } from 'lucide-react';
import type { HourlyPoint, Units } from '../types/weather';
import { convertTemp, formatHourLabel, formatTemp } from '../lib/units';
import { getWmoInfo } from '../lib/wmo';
import { WeatherIcon } from './WeatherIcon';

interface HourlyScrubberProps {
  hourly: HourlyPoint[];
  selectedIndex: number | null;
  units: Units;
  isLight?: boolean;
  onSelectIndex: (index: number | null) => void;
}

export function HourlyScrubber({
  hourly,
  selectedIndex,
  units,
  isLight = false,
  onSelectIndex,
}: HourlyScrubberProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const width = 760;
  const height = 190;
  const padX = 28;
  const padTop = 34;
  const padBottom = 42;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const { points, minTemp, maxTemp, linePath, areaPath } = useMemo(() => {
    if (hourly.length === 0) {
      return { points: [], minTemp: 0, maxTemp: 10, linePath: '', areaPath: '' };
    }
    const temps = hourly.map((h) => convertTemp(h.temperature, units.temperature));
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    const range = Math.max(2, maxT - minT);

    const pts = hourly.map((h, i) => {
      const x = padX + (i / Math.max(1, hourly.length - 1)) * chartW;
      const t = convertTemp(h.temperature, units.temperature);
      const y = padTop + (1 - (t - minT) / range) * chartH;
      return { x, y, h, i };
    });

    const line = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

    return { points: pts, minTemp: minT, maxTemp: maxT, linePath: line, areaPath: area };
  }, [hourly, units.temperature, chartW, chartH]);

  const updateIndexFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || hourly.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padX, Math.min(width - padX, relX));
    const ratio = (clamped - padX) / chartW;
    const idx = Math.round(ratio * (hourly.length - 1));
    onSelectIndex(idx);
  };

  const activeIdx = selectedIndex ?? 0;
  const activePoint = points[activeIdx];

  return (
    <section className="glass-panel rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">24-Hour Timeline</h2>
          <p className="text-xs text-white/60">
            Drag or tap along the curve to scrub hourly conditions in the hero panel
          </p>
        </div>
        {selectedIndex !== null && (
          <button
            type="button"
            onClick={() => onSelectIndex(null)}
            className="glass-chip flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-sky-100 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Back to Live
          </button>
        )}
      </div>

      <div className="mt-4 overflow-x-auto no-scrollbar">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="h-48 w-full min-w-[540px] touch-none select-none cursor-ew-resize"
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
            <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guides */}
          <line
            x1={padX}
            x2={width - padX}
            y1={padTop}
            y2={padTop}
            stroke={isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.08)'}
            strokeDasharray="4 6"
          />
          <line
            x1={padX}
            x2={width - padX}
            y1={padTop + chartH / 2}
            y2={padTop + chartH / 2}
            stroke={isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.08)'}
            strokeDasharray="4 6"
          />
          <line
            x1={padX}
            x2={width - padX}
            y1={padTop + chartH}
            y2={padTop + chartH}
            stroke={isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.12)'}
          />

          {/* Precipitation probability bars */}
          {points.map((p) => {
            const prob = Math.max(0, Math.min(100, p.h.precipitationProbability));
            if (prob <= 0) return null;
            const barH = (prob / 100) * (chartH * 0.48);
            return (
              <rect
                key={p.h.time}
                x={p.x - 5}
                y={padTop + chartH - barH}
                width={10}
                height={barH}
                rx={3}
                fill="rgba(56, 189, 248, 0.25)"
              />
            );
          })}

          {/* Temperature curve */}
          {areaPath && <path d={areaPath} fill="url(#tempAreaGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={isLight ? '#0284c7' : '#7dd3fc'}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Scrubber indicator */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padTop - 8}
                y2={padTop + chartH}
                stroke={isLight ? 'rgba(15,23,42,0.4)' : 'rgba(255,255,255,0.45)'}
                strokeWidth="1.5"
                strokeDasharray="3 4"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={7}
                fill="#0ea5e9"
                stroke="#ffffff"
                strokeWidth="2.5"
              />
              <text
                x={activePoint.x}
                y={activePoint.y - 14}
                textAnchor="middle"
                fill={isLight ? '#0f172a' : '#ffffff'}
                fontSize="13"
                fontWeight="700"
              >
                {formatTemp(activePoint.h.temperature, units.temperature)}
              </text>
            </g>
          )}

          {/* X-axis labels every 3 hours */}
          {points
            .filter((_, i) => i % 3 === 0 || i === points.length - 1)
            .map((p) => (
              <text
                key={`lbl-${p.h.time}`}
                x={p.x}
                y={height - 14}
                textAnchor="middle"
                fill={
                  p.i === activeIdx
                    ? isLight
                      ? '#0f172a'
                      : '#ffffff'
                    : isLight
                      ? 'rgba(15,23,42,0.62)'
                      : 'rgba(255,255,255,0.6)'
                }
                fontSize="11"
                fontWeight={p.i === activeIdx ? '700' : '500'}
              >
                {p.i === 0 ? 'Now' : formatHourLabel(p.h.time)}
              </text>
            ))}

          {/* Range hints */}
          <text
            x={4}
            y={padTop + 4}
            fill={isLight ? 'rgba(15,23,42,0.52)' : 'rgba(255,255,255,0.45)'}
            fontSize="10"
          >
            {Math.round(maxTemp)}°
          </text>
          <text
            x={4}
            y={padTop + chartH}
            fill={isLight ? 'rgba(15,23,42,0.52)' : 'rgba(255,255,255,0.45)'}
            fontSize="10"
          >
            {Math.round(minTemp)}°
          </text>
        </svg>
      </div>

      {/* Compact clickable strip for keyboard/tap convenience */}
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
        {hourly.slice(0, 12).map((h, i) => {
          const isSelected = selectedIndex === i || (selectedIndex === null && i === 0);
          const info = getWmoInfo(h.weatherCode, h.isDay);
          return (
            <button
              key={h.time}
              type="button"
              onClick={() => onSelectIndex(i === 0 ? null : i)}
              className={`flex min-w-[66px] flex-col items-center gap-1 rounded-2xl border px-2 py-2 text-xs transition-all cursor-pointer ${
                isSelected
                  ? 'bg-sky-400/25 border-sky-300/45 text-white'
                  : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
              }`}
            >
              <span className="text-[11px] font-medium">
                {i === 0 ? 'Now' : formatHourLabel(h.time)}
              </span>
              <WeatherIcon name={info.icon} className="h-5 w-5" />
              <span className="font-semibold tabular-nums">
                {formatTemp(h.temperature, units.temperature)}
              </span>
              {h.precipitationProbability >= 10 && (
                <span className="flex items-center gap-0.5 text-[10px] text-sky-300 tabular-nums">
                  <CloudRain className="h-2.5 w-2.5" />
                  {h.precipitationProbability}%
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
