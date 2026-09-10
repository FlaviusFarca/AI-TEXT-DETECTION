"use client";

import { useEffect, useState } from "react";
import { WifiOff, CheckCircle2 } from "lucide-react";

export function ServiceWorkerRegister() {
  const [isOffline, setIsOffline] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const isDev =
      process.env.NODE_ENV !== "production" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    if (isDev) {
      // In development, unregister any active service worker and purge caches
      // to prevent stale chunk poisoning and Webpack runtime errors.
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
      });
      if ("caches" in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            caches.delete(key);
          }
        });
      }
      return;
    }

    // Register Service Worker in production
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        // Check for worker updates
        reg.onupdatefound = () => {
          const installingWorker = reg.installing;
          if (installingWorker) {
            installingWorker.onstatechange = () => {
              if (installingWorker.state === "installed" && navigator.serviceWorker.controller) {
                // New version available - force activation by sending SKIP_WAITING
                console.info("[TextScan PWA] New update available; sending SKIP_WAITING.");
                installingWorker.postMessage({ action: "SKIP_WAITING" });
              }
            };
          }
        };
      })
      .catch((err) => {
        console.warn("[TextScan PWA] Service Worker registration failed:", err);
      });

    const handleOffline = () => {
      setIsOffline(true);
      setWasOffline(true);
    };

    const handleOnline = () => {
      setIsOffline(false);
      // Automatically hide reconnection toast after 3.5s
      const timer = setTimeout(() => {
        setWasOffline(false);
      }, 3500);
      return () => clearTimeout(timer);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (isOffline) {
    return (
      <aside
        aria-live="assertive"
        aria-label="Offline status notice"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2 bg-amber-900 text-amber-50 text-xs font-medium rounded-full shadow-lg border border-amber-700/50 backdrop-blur-sm animate-fade-in"
      >
        <WifiOff size={14} className="text-amber-400 shrink-0" />
        <span>You are currently offline. Cached interface and guide are accessible.</span>
      </aside>
    );
  }

  if (wasOffline && !isOffline) {
    return (
      <aside
        aria-live="polite"
        aria-label="Online status notice"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2 bg-emerald-900 text-emerald-50 text-xs font-medium rounded-full shadow-lg border border-emerald-700/50 backdrop-blur-sm animate-fade-in"
      >
        <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
        <span>Connection restored. Back online.</span>
      </aside>
    );
  }

  return null;
}
