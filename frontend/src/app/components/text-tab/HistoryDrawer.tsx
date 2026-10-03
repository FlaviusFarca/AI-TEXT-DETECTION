import React, { useEffect } from "react";
import Image from "next/image";
import { X, Trash2 } from "lucide-react";
import type { HistoryEntry } from "../../types";
import { getVerdictStyles } from "../../utils/semanticColors";
import { ASSET_PATHS } from "../../utils/assets";

interface HistoryDrawerProps {
  showHistory: boolean;
  setShowHistory: (show: boolean) => void;
  history: HistoryEntry[];
  clearHistory: () => void;
  onDeleteEntry?: (id: string | number) => void;
  onRestore: (entry: HistoryEntry) => void;
  threshold?: number;
}

export function HistoryDrawer({
  showHistory,
  setShowHistory,
  history,
  clearHistory,
  onDeleteEntry,
  onRestore,
  threshold = 50,
}: HistoryDrawerProps) {
  const [confirmDelete, setConfirmDelete] = React.useState(false);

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
      role="button"
      tabIndex={0}
      aria-label="Close history drawer"
      onClick={() => setShowHistory(false)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setShowHistory(false);
        }
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-xs cursor-pointer animate-in fade-in duration-200"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Analysis History"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto cursor-default animate-in slide-in-from-right duration-200"
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-200/80">
            <div className="flex items-center gap-2.5">
              <div className="w-5 h-5 rounded-md overflow-hidden shrink-0 shadow-2xs">
                <Image
                  src={ASSET_PATHS.marks.history}
                  alt="Analysis History"
                  width={20}
                  height={20}
                  className="w-full h-full object-cover"
                />
              </div>
              <h3 className="font-display font-bold text-base text-slate-900">Analysis History</h3>
            </div>
            <button
              onClick={() => setShowHistory(false)}
              aria-label="Close history drawer"
              className="p-1 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:outline-none"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {history.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">No analyses recorded yet.</p>
            ) : (
              history.map((item) => {
                const primary = item.response.results?.[0];
                const aiPct = primary?.prob_ai ?? 0;
                const { verdictLabel, badgeClass } = getVerdictStyles(
                  primary?.label || "",
                  aiPct,
                  threshold
                );

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onRestore(item);
                      setShowHistory(false);
                    }}
                    className="w-full text-left p-3.5 border border-slate-200/80 rounded-xl hover:border-slate-400 hover:bg-slate-50/80 cursor-pointer transition-all space-y-2 focus:outline-none focus:ring-2 focus:ring-slate-900 active:scale-[0.99] shadow-2xs block"
                  >
                    <div className="flex justify-between items-center text-[11px]">
                      <div className="flex items-center gap-1.5 font-mono tabular-nums text-slate-400">
                        <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        {primary?.model_key && (
                          <span className="bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded font-medium text-[9.5px]">
                            {primary.model_key.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <span className={`font-semibold px-2 py-0.5 rounded-md text-[10px] ${badgeClass}`}>
                        {verdictLabel} ({aiPct.toFixed(0)}%)
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 line-clamp-2 leading-relaxed">
                      &ldquo;{item.textSnippet}&rdquo;
                    </p>
                    <div className="flex items-center justify-between text-[10.5px] text-slate-400 pt-1 border-t border-slate-100">
                      <div className="flex items-center gap-2 truncate">
                        {primary?.sha256_hash && (
                          <span className="font-mono truncate max-w-[140px]">
                            sha256: {primary?.sha256_hash?.slice(0, 10) || "—"}...
                          </span>
                        )}
                        <span className="text-slate-600 font-medium text-[9.5px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                          SQL Audit
                        </span>
                      </div>
                      {onDeleteEntry && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteEntry(item.id);
                          }}
                          title="Delete scan from history"
                          aria-label="Delete this scan"
                          className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 transition-colors shrink-0"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {history.length > 0 && (
          <div className="pt-4 border-t border-slate-200">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    clearHistory();
                    setConfirmDelete(false);
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 text-xs text-white bg-rose-600 hover:bg-rose-700 py-2 rounded-xl font-medium cursor-pointer transition-colors shadow-2xs"
                >
                  <Trash2 size={13} />
                  Confirm Clear
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                className="w-full flex items-center justify-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 py-2 border border-rose-200 rounded-xl hover:bg-rose-50 cursor-pointer transition-colors"
              >
                <Trash2 size={13} />
                Clear all history
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
