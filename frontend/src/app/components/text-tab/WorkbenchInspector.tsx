import React from "react";
import {
  Clock,
  ArrowRight,
  Layers,
  AlignLeft,
  Activity,
  ScanText,
  FileText,
} from "lucide-react";
import { SingleResultCard } from "./SingleResultCard";
import { CompareCard } from "./CompareCard";
import { HighlightedText } from "./HighlightedText";
import { LinguisticsPanel } from "./LinguisticsPanel";
import type { DetectionResult, LinguisticsData, HistoryEntry } from "../../types";
import { useMounted } from "../../hooks/useMounted";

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
  const isMounted = useMounted();

  if (!hasDetected) {
    /* ── Clean, purposeful workspace empty state ── */
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between min-h-[440px] shadow-xs">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ScanText size={16} className="text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">Analysis Inspector</h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Ready</span>
        </div>

        {/* Empty state core prompt */}
        <div className="py-8 my-auto text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <FileText size={18} />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-slate-900">No text evaluated yet</h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Enter or paste content in the editor and click Detect to view AI probability, sentence breakdown, and stylometrics.
            </p>
          </div>
          <div className="pt-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 bg-slate-50 border border-slate-200/70 px-2.5 py-1 rounded-md">
              <span>Shortcut:</span>
              <kbd className="font-mono text-slate-600 font-medium">⌘ + ↵</kbd>
            </span>
          </div>
        </div>

        {/* Recent Verifications list */}
        {isMounted && recentHistory.length > 0 ? (
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 flex items-center gap-1.5">
                <Clock size={13} className="text-slate-400" />
                <span>Recent scans</span>
              </span>
              <button
                type="button"
                onClick={onOpenHistory}
                className="text-[11px] text-slate-500 hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>View all ({historyCount})</span>
                <ArrowRight size={11} />
              </button>
            </div>

            <div className="space-y-1.5">
              {recentHistory.slice(0, 3).map((item) => {
                const topRes = item.response.results[0];
                const verdict = topRes?.label || "Unknown";
                const probAi = topRes?.prob_ai || 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectHistoryEntry(item)}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200/80 transition-all flex items-center justify-between gap-3 text-xs group cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-700 truncate font-normal group-hover:text-slate-900">
                        {item.textSnippet}
                      </p>
                      <span className="font-mono text-[10px] text-slate-400">
                        {item.timestamp}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded ${
                        verdict === "Human-Written"
                          ? "bg-emerald-50 text-emerald-700"
                          : verdict === "Mixed Origin"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {probAi.toFixed(0)}% AI
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>Evaluations in this session will appear here</span>
            <span className="font-mono text-[10px]">Session storage</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
      {/* Clean Segmented Tab Switcher */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div role="tablist" aria-label="Inspection panels" className="flex items-center gap-1 p-0.5 bg-slate-200/60 rounded-lg">
          {[
            { key: "overview", label: "Overview", icon: Layers },
            { key: "sentences", label: "Sentences", icon: AlignLeft },
            { key: "linguistics", label: "Linguistics", icon: Activity },
          ].map(({ key, label, icon: Icon }) => {
            const isActive = activeInspectorTab === key;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveInspectorTab(key as "overview" | "sentences" | "linguistics" | "progression")}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                  isActive
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon size={13} className={isActive ? "text-slate-900" : "text-slate-400"} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-slate-500 font-medium">
          {topResult?.model || "RoBERTa"}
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
              <div className="flex flex-col gap-4">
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
      </div>
    </div>
  );
}
