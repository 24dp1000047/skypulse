import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, ExternalLink, ShieldCheck, Smartphone, X } from 'lucide-react';

const APK_URL = 'https://github.com/24dp1000047/skypulse/releases/latest/download/SkyPulse.apk';
const RELEASES_URL = 'https://github.com/24dp1000047/skypulse/releases/latest';
const DISMISS_KEY = 'skypulse:v1:installBannerDismissed';

export function InstallAppBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // Ignore storage errors
    }
    const timer = window.setTimeout(() => setVisible(true), 600);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible || Capacitor.isNativePlatform()) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <aside
      role="dialog"
      aria-label="Install SkyPulse Android App"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[370px] z-50 overflow-hidden rounded-3xl border border-white/15 bg-slate-950/92 shadow-2xl shadow-black/60 backdrop-blur-xl animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      {/* Top accent bar matching SkyPulse theme */}
      <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-500" />

      <div className="p-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-lg shadow-sky-500/25">
            <Download className="h-6 w-6 text-white" />
          </div>

          <div className="min-w-0 flex-1 pr-6">
            <h3 className="text-base font-bold tracking-tight text-white">Install SkyPulse App</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-white/65">
              Live animated skies, native GPS accuracy &amp; instant weather alerts on Android.
            </p>
          </div>

          <button
            type="button"
            onClick={dismiss}
            aria-label="Close install banner"
            className="absolute right-3 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-white/60 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <a
            href={APK_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-2.5 text-xs font-semibold text-white shadow-md shadow-sky-500/25 hover:from-sky-400 hover:to-indigo-400 transition-all"
          >
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>Download APK</span>
          </a>

          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/6 px-3 py-2.5 text-xs font-semibold text-white/90 hover:bg-white/12 transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-sky-300" />
            <span>Release Page</span>
          </a>
        </div>

        <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px]">
          <span className="flex items-center gap-1.5 font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Ad-Free &amp; Open Source
          </span>
          <button
            type="button"
            onClick={dismiss}
            className="font-medium text-white/55 hover:text-white transition-colors cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </aside>
  );
}
