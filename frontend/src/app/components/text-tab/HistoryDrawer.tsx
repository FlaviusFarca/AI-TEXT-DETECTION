import React from "react";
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
  if (!showHistory) return null;

  return (
    <div
      onClick={() => setShowHistory(false)}
      className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-xs cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto cursor-default"
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-[#C8D6EB]">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-[#3B49DF]" />
              <h3 className="font-display font-bold text-base text-[#0B1E3B]">Analysis History</h3>
            </div>
            <button
              onClick={() => setShowHistory(false)}
              className="p-1 text-[#52637D] hover:text-[#0B1E3B] rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {history.length === 0 ? (
              <p className="text-xs text-[#9AA7C0] text-center py-8">No analyses recorded yet.</p>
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
                    className="p-3 border border-[#C8D6EB] rounded-xl hover:border-[#3B49DF] hover:bg-[#F8FAFC] cursor-pointer transition-all space-y-1.5 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#3B49DF]"
                  >
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="font-mono text-[#52637D]">
                        {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <span
                        className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                          isAi ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {isAi ? "AI-Generated" : "Human"} ({aiPct.toFixed(0)}%)
                      </span>
                    </div>
                    <p className="text-xs text-[#0B1E3B] line-clamp-2 italic">
                      &ldquo;{item.textSnippet}&rdquo;
                    </p>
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
