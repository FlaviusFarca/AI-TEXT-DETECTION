"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────────

export type ToastType = "success" | "error" | "info";

interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  addToast: (message: string, type?: ToastType) => void;
}

// ── Context ───────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue | null>(null);

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

// ── Single Toast Item ─────────────────────────────────────────────────────────

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
} as const;

const STYLES = {
  success: {
    container: "bg-white border border-emerald-200 shadow-lg shadow-emerald-500/10",
    icon: "text-emerald-500",
    bar: "bg-emerald-400",
  },
  error: {
    container: "bg-white border border-red-200 shadow-lg shadow-red-500/10",
    icon: "text-red-500",
    bar: "bg-red-400",
  },
  info: {
    container: "bg-white border border-[#4F46E5]/20 shadow-lg shadow-[#4F46E5]/10",
    icon: "text-[#4F46E5]",
    bar: "bg-[#4F46E5]",
  },
} as const;

function ToastItem({
  toast,
  onRemove,
}: {
  toast: Toast;
  onRemove: (id: number) => void;
}) {
  const Icon = ICONS[toast.type];
  const styles = STYLES[toast.type];
  const { id } = toast;

  useEffect(() => {
    const timer = setTimeout(() => {
      onRemove(id);
    }, 4500);
    return () => clearTimeout(timer);
  }, [id, onRemove]);

  return (
    <div
      className={`pointer-events-auto relative flex items-start gap-3 px-4 py-3 rounded-xl min-w-[280px] max-w-[360px] overflow-hidden
        animate-in slide-in-from-right-4 fade-in duration-300 ${styles.container}`}
    >
      {/* Color bar */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${styles.bar} rounded-l-xl`} />

      {/* Icon */}
      <Icon size={16} className={`mt-0.5 shrink-0 ${styles.icon}`} />

      {/* Message */}
      <p className="text-[13px] font-medium text-[#0F172A] leading-snug flex-1 pr-1">
        {toast.message}
      </p>

      {/* Close */}
      <button
        onClick={() => onRemove(toast.id)}
        aria-label="Close notification"
        className="shrink-0 text-[#94A3B8] hover:text-[#0F172A] transition-colors cursor-pointer mt-0.5 focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded"
      >
        <X size={14} />
      </button>
    </div>
  );
}

// ── Provider + Container ──────────────────────────────────────────────────────

let nextId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((message: string, type: ToastType = "info") => {
    const id = nextId++;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}

      {/* Toast Container — fixed bottom-right with pointer-events-none */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[60] flex flex-col gap-2 items-end pointer-events-none max-w-[calc(100vw-2rem)]">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
