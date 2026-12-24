import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, BellOff, BellRing, Check, SlidersHorizontal, X } from 'lucide-react';
import type { EarthquakeEvent, WeatherForecast } from '../types/weather';
import {
  DEFAULT_ALERT_THRESHOLDS,
  evaluateAlerts,
  type AlertThresholds,
} from '../lib/alerts';

interface WeatherAlertsProps {
  forecast: WeatherForecast;
  earthquakes?: EarthquakeEvent[];
}

const THRESHOLDS_KEY = 'skypulse:v1:alertThresholds';

export function WeatherAlerts({ forecast, earthquakes = [] }: WeatherAlertsProps) {
  const [thresholds, setThresholds] = useState<AlertThresholds>(() => {
    try {
      const raw = window.localStorage.getItem(THRESHOLDS_KEY);
      return raw ? { ...DEFAULT_ALERT_THRESHOLDS, ...(JSON.parse(raw) as Partial<AlertThresholds>) } : DEFAULT_ALERT_THRESHOLDS;
    } catch {
      return DEFAULT_ALERT_THRESHOLDS;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const lastSentRef = useRef<string>('');
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(THRESHOLDS_KEY, JSON.stringify(thresholds));
    } catch {
      // Ignore storage errors
    }
  }, [thresholds]);

  useEffect(() => {
    setDismissedIds([]);
  }, [forecast.city.id]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const alerts = useMemo(
    () => evaluateAlerts(forecast, thresholds, earthquakes),
    [forecast, thresholds, earthquakes],
  );
  const visibleAlerts = alerts.filter((a) => !dismissedIds.includes(a.id));

  // Send one non-spammy browser notification when new alerts trigger
  useEffect(() => {
    if (!thresholds.notificationsEnabled || alerts.length === 0) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const sig = `${forecast.city.id}:${alerts.map((a) => a.id).sort().join(',')}`;
    if (lastSentRef.current === sig) return;
    lastSentRef.current = sig;

    const top = alerts[0];
    try {
      new Notification(`SkyPulse Alert — ${forecast.city.name}`, {
        body: `${top.title}: ${top.detail}`,
      });
    } catch {
      // Ignore notification errors on restricted environments
    }
  }, [alerts, forecast.city.id, forecast.city.name, thresholds.notificationsEnabled]);

  const toggleNotifications = async () => {
    setNotifStatus(null);
    if (thresholds.notificationsEnabled) {
      setThresholds((t) => ({ ...t, notificationsEnabled: false }));
      return;
    }

    if (typeof Notification === 'undefined') {
      setNotifStatus('Browser notifications are not supported on this device.');
      return;
    }

    if (Notification.permission === 'granted') {
      setThresholds((t) => ({ ...t, notificationsEnabled: true }));
      setNotifStatus('Alerts enabled! You will be notified when thresholds are crossed.');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setThresholds((t) => ({ ...t, notificationsEnabled: true }));
      setNotifStatus('Alerts enabled!');
    } else {
      setNotifStatus('Notification permission denied in browser settings.');
    }
  };

  return (
    <div ref={panelRef} className="relative flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-white/75">
          {alerts.length > 0 ? (
            <span className="flex items-center gap-1.5 text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              {alerts.length} active weather {alerts.length === 1 ? 'alert' : 'alerts'} for{' '}
              {forecast.city.name}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-emerald-200/90">
              <Check className="h-3.5 w-3.5" />
              No active threshold alerts for {forecast.city.name}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen((v) => !v)}
          className={`glass-chip flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
            thresholds.notificationsEnabled ? 'text-sky-200 border-sky-300/35' : 'text-white/80'
          }`}
        >
          {thresholds.notificationsEnabled ? (
            <BellRing className="h-3.5 w-3.5 text-sky-300" />
          ) : (
            <Bell className="h-3.5 w-3.5" />
          )}
          <span>Alerts &amp; Thresholds</span>
          <SlidersHorizontal className="h-3 w-3 opacity-70" />
        </button>
      </div>

      {/* Settings popover */}
      {settingsOpen && (
        <div className="theme-popover glass-panel absolute right-0 top-8 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Alert Thresholds</h3>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void toggleNotifications()}
            className={`mt-3 flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              thresholds.notificationsEnabled
                ? 'border-sky-300/40 bg-sky-400/20 text-sky-100'
                : 'border-white/15 bg-white/6 text-white/85 hover:bg-white/10'
            }`}
          >
            <span className="flex items-center gap-2">
              {thresholds.notificationsEnabled ? (
                <BellRing className="h-4 w-4 text-sky-300" />
              ) : (
                <BellOff className="h-4 w-4 text-white/60" />
              )}
              Browser Notifications
            </span>
            <span>{thresholds.notificationsEnabled ? 'ON' : 'OFF'}</span>
          </button>

          {notifStatus && (
            <p className="mt-2 text-[11px] text-sky-200/90">{notifStatus}</p>
          )}

          <div className="mt-4 flex flex-col gap-3 text-xs">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-white/80">
                <span>Rain probability alert</span>
                <span className="font-semibold tabular-nums">≥ {thresholds.rainProbPct}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={95}
                step={5}
                value={thresholds.rainProbPct}
                onChange={(e) =>
                  setThresholds((t) => ({ ...t, rainProbPct: Number(e.target.value) }))
                }
                className="accent-sky-400 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-white/80">
                <span>Air quality (US AQI) alert</span>
                <span className="font-semibold tabular-nums">≥ {thresholds.aqiLimit}</span>
              </div>
              <input
                type="range"
                min={50}
                max={250}
                step={10}
                value={thresholds.aqiLimit}
                onChange={(e) =>
                  setThresholds((t) => ({ ...t, aqiLimit: Number(e.target.value) }))
                }
                className="accent-emerald-400 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-white/80">
                <span>Wind gust alert</span>
                <span className="font-semibold tabular-nums">≥ {thresholds.windGustKmh} km/h</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={thresholds.windGustKmh}
                onChange={(e) =>
                  setThresholds((t) => ({ ...t, windGustKmh: Number(e.target.value) }))
                }
                className="accent-cyan-400 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-white/80">
                <span>UV index alert</span>
                <span className="font-semibold tabular-nums">≥ {thresholds.uvLimit}</span>
              </div>
              <input
                type="range"
                min={3}
                max={11}
                step={1}
                value={thresholds.uvLimit}
                onChange={(e) =>
                  setThresholds((t) => ({ ...t, uvLimit: Number(e.target.value) }))
                }
                className="accent-amber-400 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* Active alert banners */}
      {visibleAlerts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {visibleAlerts.map((alert) => {
            const isCritical = alert.severity === 'critical';
            const isWarning = alert.severity === 'warning';
            const tone = isCritical
              ? 'border-rose-400/65 bg-gradient-to-r from-rose-600/35 via-red-600/28 to-rose-900/40 text-rose-50 shadow-lg shadow-rose-950/50 ring-1 ring-rose-400/35'
              : isWarning
                ? 'border-amber-400/55 bg-gradient-to-r from-amber-500/28 via-orange-500/20 to-amber-900/30 text-amber-50 shadow-md shadow-amber-950/40 ring-1 ring-amber-400/25'
                : 'border-sky-400/45 bg-gradient-to-r from-sky-500/24 via-cyan-500/18 to-slate-900/40 text-sky-50 shadow-md shadow-sky-950/35';
            const iconBox = isCritical
              ? 'bg-rose-500/35 border-rose-300/50 text-rose-100'
              : isWarning
                ? 'bg-amber-500/30 border-amber-300/45 text-amber-100'
                : 'bg-sky-500/25 border-sky-300/40 text-sky-100';
            return (
              <div
                key={alert.id}
                className={`relative overflow-hidden backdrop-blur-xl flex items-start justify-between gap-2.5 rounded-2xl border px-3.5 py-3 text-xs ${tone}`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${iconBox}`}
                  >
                    {isCritical && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-80" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-300" />
                      </span>
                    )}
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold tracking-tight text-white">{alert.title}</span>
                      {isCritical && (
                        <span className="rounded-full bg-rose-500/45 border border-rose-300/50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-50">
                          Danger
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug opacity-95">{alert.detail}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedIds((prev) => [...prev, alert.id])}
                  aria-label={`Dismiss ${alert.title}`}
                  className="rounded-lg p-1 opacity-75 hover:opacity-100 hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
