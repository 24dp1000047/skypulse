import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, Sparkles, X } from 'lucide-react';

const RELEASES_API = 'https://api.github.com/repos/24dp1000047/skypulse/releases/latest';
const APK_URL = 'https://github.com/24dp1000047/skypulse/releases/latest/download/SkyPulse.apk';
const INSTALLED_BUILD_TIME = (import.meta.env.VITE_APK_BUILD_TIME as string | undefined)?.trim();

interface UpdateInfo {
  sizeMb: string;
  updatedAt: string;
}

export function AppUpdateBanner() {
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !INSTALLED_BUILD_TIME) return;

    const installedMs = Date.parse(INSTALLED_BUILD_TIME);
    if (Number.isNaN(installedMs)) return;

    const controller = new AbortController();

    fetch(RELEASES_API, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { assets?: Array<{ name?: string; size?: number; updated_at?: string }> } | null) => {
        const asset = data?.assets?.find((a) => a.name === 'SkyPulse.apk');
        if (!asset?.updated_at) return;

        const remoteMs = Date.parse(asset.updated_at);
        // 2-minute buffer prevents a brand-new APK from flagging itself during upload
        if (!Number.isNaN(remoteMs) && remoteMs > installedMs + 2 * 60 * 1000) {
          setUpdate({
            sizeMb: asset.size ? `${(asset.size / (1024 * 1024)).toFixed(1)} MB` : '',
            updatedAt: new Date(remoteMs).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            }),
          });
        }
      })
      .catch(() => {
        // Silently ignore offline / rate-limit errors
      });

    return () => controller.abort();
  }, []);

  if (!update || dismissed || !Capacitor.isNativePlatform()) return null;

  return (
    <div className="glass-panel mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-sky-300/40 bg-sky-500/20 px-3.5 py-2.5 text-xs text-white shadow-lg">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-400/25 border border-sky-300/35">
          <Sparkles className="h-4 w-4 text-sky-200" />
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-white">New SkyPulse Update Available</div>
          <div className="text-[11px] text-sky-100/80">
            Updated {update.updatedAt}
            {update.sizeMb ? ` · ${update.sizeMb}` : ''} — tap to install latest features
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 ml-auto">
        <a
          href={APK_URL}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:from-sky-400 hover:to-indigo-400 transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Update
        </a>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss update banner"
          className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
