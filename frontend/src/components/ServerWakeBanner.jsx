import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");
const SLOW_THRESHOLD_MS = 3000;

export default function ServerWakeBanner() {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    let inFlight = 0;
    let timer = null;

    const startTracking = () => {
      inFlight += 1;
      if (inFlight === 1 && !timer) {
        timer = setTimeout(() => {
          setVisible(true);
        }, SLOW_THRESHOLD_MS);
      }
    };

    const stopTracking = () => {
      inFlight = Math.max(0, inFlight - 1);
      if (inFlight === 0) {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        setVisible(false);
        setDismissed(false);
      }
    };

    window.fetch = async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input?.url || "";

      // Track only backend REST calls; skip Socket.IO long-polling
      const isBackendCall =
        Boolean(API_URL) &&
        url.startsWith(API_URL) &&
        !url.includes("/socket.io");

      if (!isBackendCall) {
        return originalFetch(input, init);
      }

      startTracking();
      try {
        return await originalFetch(input, init);
      } finally {
        stopTracking();
      }
    };

    // Kick off the silent pre-warm ping through the tracked fetch
    window.fetch(`${API_URL}/health`).catch(() => {});

    return () => {
      window.fetch = originalFetch;
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!visible || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 max-w-sm flex items-start gap-3 px-4 py-3 rounded-xl bg-slate-900/95 border border-emerald-500/30 shadow-xl backdrop-blur-md text-slate-200"
    >
      <Loader2 className="w-4 h-4 text-emerald-400 animate-spin shrink-0 mt-0.5" />
      <div className="text-xs leading-relaxed">
        <p className="font-semibold text-white">Waking up server...</p>
        <p className="text-slate-400">
          Free-tier cold starts can take ~30–50s on the first visit. Hang tight!
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss notice"
        className="text-slate-500 hover:text-slate-300 transition cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}