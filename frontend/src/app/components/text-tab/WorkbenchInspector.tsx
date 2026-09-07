import React from "react";
import { ArrowRight } from "lucide-react";
import { SingleResultCard } from "./SingleResultCard";
import { CompareCard } from "./CompareCard";
import { HighlightedText } from "./HighlightedText";
import { LinguisticsPanel } from "./LinguisticsPanel";
import { EvolutionChart } from "./EvolutionChart";
import type { DetectionResult, LinguisticsData, HistoryEntry } from "../../types";

export interface WorkbenchInspectorProps {
  hasDetected: boolean;
  topResult: DetectionResult | null;
  results: DetectionResult[];
  mode: "single" | "compare";
  threshold: number;
  linguistics?: LinguisticsData;
  activeInspectorTab: "overview" | "sentences" | "linguistics" | "progression";
  setActiveInspectorTab: (tab: "overview" | "sentences" | "linguistics" | "progression") => void;
  hoveredSegment: {
    text: string;
    prob: number;
    is_data: boolean;
    idx: number;
  } | null;
  setHoveredSegment: (seg: {
    text: string;
    prob: number;
    is_data: boolean;
    idx: number;
  } | null) => void;
  recentHistory: HistoryEntry[];
  historyCount: number;
  onOpenHistory: () => void;
  onDownloadPDF: (res?: DetectionResult) => void;
  onShare: (res: DetectionResult) => void;
  onSelectHistoryEntry: (entry: HistoryEntry) => void;
}

export function WorkbenchInspector({
  hasDetected,
  topResult,
  results,
  mode,
  threshold,
  linguistics,
  activeInspectorTab,
  setActiveInspectorTab,
  hoveredSegment,
  setHoveredSegment,
  recentHistory,
  historyCount,
  onOpenHistory,
  onDownloadPDF,
  onShare,
  onSelectHistoryEntry,
}: WorkbenchInspectorProps) {
  if (!hasDetected) {
    /* Idle State (Recent Verifications & Status) */
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)] p-5 flex flex-col justify-between min-h-[380px]">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <span className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
              Recent Verifications
            </span>
            {(recentHistory.length > 0 || historyCount > 0) && (
              <button
                onClick={onOpenHistory}
                className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>View full history</span>
                <ArrowRight size={12} />
              </button>
            )}
          </div>

          {recentHistory.length > 0 ? (
            <div className="mt-2">
              {recentHistory.map((item) => {
                const topRes = item.response.results[0];
                const verdict = topRes?.label || "Unknown";
                const probAi = topRes?.prob_ai || 0;
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectHistoryEntry(item)}
                    className="p-3 rounded-lg bg-transparent hover:bg-slate-50 transition-all duration-150 cursor-pointer space-y-1.5 group active:scale-[0.99] border-b border-slate-100 last:border-b-0"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-slate-400">{item.timestamp}</span>
                      <span
                        className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-md ${
                          verdict === "Human-Written"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : verdict === "Mixed Origin"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {verdict} ({probAi.toFixed(1)}%)
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.textSnippet}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <p className="text-xs">No prior scans in this session.</p>
              <p className="text-[11px] text-slate-400">Paste or type text on the left to begin.</p>
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end text-[11px] text-slate-500">
          <span className="font-mono text-[10px] text-slate-400 font-medium bg-slate-50 border border-slate-200/80 px-1.5 py-0.5 rounded">
            ⌘/Ctrl + ↵
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden flex flex-col">
      {/* Inspector Dock Tabs Header */}
      <div className="px-4 pt-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div role="tablist" aria-label="Inspection panels" className="flex items-center gap-1 -mb-px">
          {[
            { key: "overview", label: "Overview" },
            { key: "sentences", label: "Sentences" },
            { key: "linguistics", label: "Linguistics" },
            { key: "progression", label: "Progression" },
          ].map(({ key, label }) => {
            const isActive = activeInspectorTab === key;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveInspectorTab(key as any)}
                className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition-all cursor-pointer ${
                  isActive
                    ? "bg-white text-[#0F172A] border-t-2 border-t-[#4F46E5] border-x border-slate-200/80 -mb-px shadow-xs"
                    : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/60 border-t-2 border-t-transparent"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-mono text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
          Live
        </span>
      </div>

      {/* Inspector Active Pane */}
      <div className="p-4 sm:p-5">
        {activeInspectorTab === "overview" && (
          <>
            {mode === "single" && topResult ? (
              <SingleResultCard
                result={topResult}
                threshold={threshold}
                onDownloadPDF={() => onDownloadPDF(topResult)}
                onShare={() => onShare(topResult)}
              />
            ) : (
              <div
                className={`grid grid-cols-1 ${
                  results.length === 2
                    ? "md:grid-cols-2"
                    : results.length >= 3
                    ? "md:grid-cols-2 lg:grid-cols-3"
                    : ""
                } gap-4`}
              >
                {results.map((r) => (
                  <CompareCard
                    key={r.model_key}
                    result={r}
                    modelLabel={r.model || r.model_key}
                    onDownloadPDF={() => onDownloadPDF(r)}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {activeInspectorTab === "sentences" && (
          <HighlightedText
            activeDisplayResult={topResult}
            threshold={threshold}
            hoveredSegment={hoveredSegment}
            setHoveredSegment={setHoveredSegment}
          />
        )}

        {activeInspectorTab === "linguistics" && (
          <LinguisticsPanel linguistics={linguistics} />
        )}

        {activeInspectorTab === "progression" && (
          <EvolutionChart activeDisplayResult={topResult} threshold={threshold} />
        )}
      </div>
    </div>
  );
}
