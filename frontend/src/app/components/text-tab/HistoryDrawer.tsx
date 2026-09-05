import React, { useEffect } from "react";
import { Clock, X, Trash2, ChevronRight } from "lucide-react";
import type { HistoryEntry } from "../../types";

interface HistoryDrawerProps {
  showHistory: boolean;
  setShowHistory: (show: boolean) => void;
  history: HistoryEntry[];
  clearHistory: () => void;
  onRestore: (entry: HistoryEntry) => void;
}

export function HistoryDrawer({
  showHistory,
  setShowHistory,
  history,
  clearHistory,
  onRestore,
}: HistoryDrawerProps) {
  // Close drawer on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && showHistory) setShowHistory(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showHistory, setShowHistory]);

  if (!showHistory) return null;

  return (
    <div
      onClick={() => setShowHistory(false)}
      className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-xs cursor-pointer animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto cursor-default animate-in slide-in-from-right duration-250 ease-spring"
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-[#0B2C6B]" />
              <h3 className="font-display font-bold text-base text-[#0A192F]">Analysis History</h3>
            </div>
            <button
              onClick={() => setShowHistory(false)}
              aria-label="Close history drawer"
              className="p-1 text-[#64748B] hover:text-[#0A192F] rounded-lg hover:bg-slate-100 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B2C6B] focus-visible:outline-none"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {history.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-8">No analyses recorded yet.</p>
            ) : (
              history.map((item) => {
                const primary = item.response.results?.[0];
                const aiPct = primary?.prob_ai ?? 0;
                const isAi = aiPct >= 50;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onRestore(item);
                        setShowHistory(false);
                      }
                    }}
                    onClick={() => {
                      onRestore(item);
                      setShowHistory(false);
                    }}
                    className="p-3.5 border border-slate-200/80 rounded-xl hover:border-[#0B2C6B] hover:bg-slate-50/60 cursor-pointer transition-all space-y-2 focus:outline-none focus:ring-2 focus:ring-[#0B2C6B] active:scale-[0.99] shadow-2xs"
                  >
                    <div className="flex justify-between items-center text-[11px]">
                      <div className="flex items-center gap-1.5 font-mono text-[#64748B]">
                        <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        {primary?.model_key && (
                          <span className="bg-[#F0F4FA] text-[#0B2C6B] border border-[#0B2C6B]/20 px-1.5 py-0.5 rounded font-semibold text-[9.5px]">
                            {primary.model_key.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-semibold px-2 py-0.5 rounded-md text-[10px] ${
                          isAi ? "bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]" : "bg-[#F0F4FA] text-[#0B2C6B] border border-[#0B2C6B]/20"
                        }`}
                      >
                        {isAi ? "AI-Generated" : "Human"} ({aiPct.toFixed(0)}%)
                      </span>
                    </div>
                    <p className="text-xs text-[#0A192F] line-clamp-2 italic leading-relaxed">
                      &ldquo;{item.textSnippet}&rdquo;
                    </p>
                    {primary?.sha256_hash && (
                      <div className="flex items-center justify-between text-[10.5px] text-[#64748B] pt-0.5 border-t border-slate-100">
                        <span className="font-mono truncate max-w-[180px]">
                          sha256: {primary.sha256_hash.slice(0, 12)}...
                        </span>
                        <span className="text-[#0B2C6B] font-semibold text-[10px] bg-[#F0F4FA] px-1.5 py-0.5 rounded border border-[#0B2C6B]/15">
                          SQL Audit Trail
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {history.length > 0 && (
          <div className="pt-4 border-t border-[#C8D6EB]">
            <button
              onClick={clearHistory}
              className="w-full flex items-center justify-center gap-1.5 text-xs text-red-600 hover:text-red-700 py-2 border border-red-200 rounded-xl hover:bg-red-50 cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
              Clear all history
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
