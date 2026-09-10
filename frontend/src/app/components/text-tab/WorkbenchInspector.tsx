import React from "react";
import Image from "next/image";
import {
  Clock,
  ArrowRight,
  Layers,
  AlignLeft,
  Activity,
  ScanText,
  Sparkles,
} from "lucide-react";
import { SingleResultCard } from "./SingleResultCard";
import { CompareCard } from "./CompareCard";
import { HighlightedText } from "./HighlightedText";
import { LinguisticsPanel } from "./LinguisticsPanel";
import type { DetectionResult, LinguisticsData, HistoryEntry } from "../../types";
import { useMounted } from "../../hooks/useMounted";
import { ASSET_PATHS } from "../../utils/assets";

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
    /* ── High-Craft Workspace Empty State with Skeleton Blueprint ── */
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-between min-h-[460px] shadow-[0_1px_3px_rgba(0,0,0,0.03),0_6px_20px_rgba(0,0,0,0.03)] transition-all">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ScanText size={16} className="text-[#4F46E5]" />
            <h3 className="text-sm font-semibold text-slate-900">Analysis Inspector</h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400 bg-slate-50 border border-slate-200/60 px-2 py-0.5 rounded-md">
            Ready
          </span>
        </div>

        {/* Empty state core prompt */}
        <div className="py-5 text-center space-y-3">
          <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto rounded-2xl p-1 shrink-0 flex items-center justify-center">
            <Image
              src={ASSET_PATHS.inspectorEmpty}
              alt="Analysis Inspector"
              width={112}
              height={112}
              className="w-full h-full object-contain"
              priority
            />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h4 className="text-sm font-semibold text-slate-900">No text evaluated yet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Enter or paste content in the editor and click Detect to view AI probability, sentence breakdown, and stylometrics.
            </p>
          </div>
        </div>

        {/* Forensic Skeleton Blueprint Preview */}
        <div className="p-3.5 rounded-xl bg-slate-50/70 border border-dashed border-indigo-200/70 space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#4F46E5]" />
              <span>Inspection Blueprint</span>
            </span>
            <span className="text-[10px] text-[#4F46E5] font-medium font-mono">Live Telemetry</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Skeleton circular gauge */}
            <div className="w-12 h-12 rounded-full border-2 border-dashed border-indigo-300/80 bg-indigo-50/50 flex items-center justify-center shrink-0">
              <span className="text-[9.5px] font-mono font-bold text-[#4F46E5]">AI %</span>
            </div>

            {/* Skeleton lines representing sentence & stylometric breakdowns */}
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <div className="h-2 rounded-full bg-emerald-200/80 flex-1" />
                <div className="h-2 rounded-full bg-amber-200/80 w-1/4" />
                <div className="h-2 rounded-full bg-rose-200/80 w-1/3" />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Per-sentence attributions</span>
                <span>18 stylometric features</span>
              </div>
            </div>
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
                className="text-[11px] text-[#4F46E5] hover:underline transition-colors flex items-center gap-1 cursor-pointer font-medium"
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
                        {(() => {
                          try {
                            const d = new Date(item.timestamp);
                            if (isNaN(d.getTime())) return item.timestamp;
                            return `${d.toLocaleDateString([], { month: "short", day: "numeric" })} · ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
                          } catch {
                            return item.timestamp;
                          }
                        })()}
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
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(0,0,0,0.03),0_6px_20px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col">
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
                    ? "bg-white text-[#4F46E5] font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon size={13} className={isActive ? "text-[#4F46E5]" : "text-slate-400"} />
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
                linguistics={linguistics}
              />
            ) : (
              <div className="flex flex-col gap-4">
                {results.map((r) => (
                  <CompareCard
                    key={r.model_key}
                    result={r}
                    modelLabel={r.model || r.model_key}
                    onDownloadPDF={() => onDownloadPDF(r)}
                    linguistics={linguistics}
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
