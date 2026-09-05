"use client";

import React, { useEffect } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Uncaught application error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex items-center justify-center p-6">
      <div className="bg-white border border-red-200 rounded-2xl p-8 max-w-md w-full shadow-lg text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <AlertCircle size={24} />
        </div>
        <h2 className="font-display font-bold text-lg text-[#0A192F]">
          Application Encountered an Error
        </h2>
        <p className="text-xs text-[#64748B] leading-relaxed">
          {error.message || "An unexpected error occurred during rendering. You can retry the operation."}
        </p>
        <button
          onClick={() => reset()}
          className="bg-[#0B2C6B] hover:bg-[#071E4A] active:scale-[0.98] text-white text-xs font-semibold py-2.5 px-5 rounded-xl transition-all inline-flex items-center gap-2 shadow-xs cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B2C6B]"
        >
          <RefreshCw size={13} />
          Try Again
        </button>
      </div>
    </div>
  );
}
