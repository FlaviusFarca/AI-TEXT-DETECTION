import React, { useState } from "react";
import { ArrowRight, Clock, ChevronDown, ShieldCheck, Sparkles, FileText, CheckCircle2 } from "lucide-react";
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
  const [isRecentOpen, setIsRecentOpen] = useState(false);

  if (!hasDetected) {
    /* Idle State (Studio Workspace Guide + On-Demand Collapsible Recent Verifications) */
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)] p-6 flex flex-col justify-between min-h-[380px] transition-all">
        {/* Studio Ready Header & Feature Highlights */}
        <div className="space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#4F46E5]">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">Forensic Analysis Studio</h3>
                <p className="text-[11px] text-slate-400">Multi-Model AI Text Verification</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Studio Ready
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-start gap-3">
              <div className="w-6 h-6 rounded-md bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 shrink-0 mt-0.5 shadow-2xs">
                <Sparkles size={13} className="text-[#4F46E5]" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-800">Neural Transformer Classification</h4>
                <p className="text-[11.5px] text-slate-500 leading-relaxed mt-0.5">
                  Calibrated RoBERTa architectures fine-tuned on diverse human and synthetic writing.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-start gap-3">
              <div className="w-6 h-6 rounded-md bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 shrink-0 mt-0.5 shadow-2xs">
                <FileText size={13} className="text-[#2563EB]" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-800">Token-Level Sentence Forensics</h4>
                <p className="text-[11.5px] text-slate-500 leading-relaxed mt-0.5">
                  Deep sentence chunking with per-token attribution heatmap and synthetic density scoring.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-start gap-3">
              <div className="w-6 h-6 rounded-md bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 shrink-0 mt-0.5 shadow-2xs">
                <CheckCircle2 size={13} className="text-emerald-600" />
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-800">Zero Retention & Privacy Guarantee</h4>
                <p className="text-[11.5px] text-slate-500 leading-relaxed mt-0.5">
                  Evaluated in volatile RAM. No raw documents or sensitive manuscripts are permanently stored.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* On-Demand Collapsible Recent Verifications (Opens only when clicked) */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          {recentHistory.length > 0 ? (
            <div className="border border-slate-200/90 rounded-xl bg-slate-50/60 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => setIsRecentOpen(!isRecentOpen)}
                className="w-full flex items-center justify-between p-3 cursor-pointer hover:bg-slate-100/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                aria-expanded={isRecentOpen}
                aria-controls="recent-verifications-list"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 shadow-2xs">
                    <Clock size={14} />
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">Recent Verifications</span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-semibold">
                        {recentHistory.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {isRecentOpen ? "Click to collapse" : "Click to view recent scans"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <span>{isRecentOpen ? "Close" : "Open"}</span>
                  <ChevronDown
                    size={15}
                    className={`text-slate-400 transition-transform duration-200 ${isRecentOpen ? "rotate-180" : ""}`}
                  />
                </div>
              </button>

              {isRecentOpen && (
                <div
                  id="recent-verifications-list"
                  className="px-3 pb-3 pt-1 border-t border-slate-200/60 space-y-2 animate-in fade-in duration-150"
                >
                  <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                    {recentHistory.map((item) => {
                      const topRes = item.response.results[0];
                      const verdict = topRes?.label || "Unknown";
                      const probAi = topRes?.prob_ai || 0;
                      return (
                        <div
                          key={item.id}
                          onClick={() => onSelectHistoryEntry(item)}
                          className="p-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200/80 hover:border-slate-300 shadow-2xs transition-all cursor-pointer space-y-1 group active:scale-[0.99]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] text-slate-400">{item.timestamp}</span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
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
                          <p className="text-xs text-slate-600 line-clamp-1 leading-relaxed">
                            {item.textSnippet}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-200/40">
                    <span className="text-[10.5px] text-slate-400">Click entry to restore in editor</span>
                    <button
                      type="button"
                      onClick={onOpenHistory}
                      className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Full History ({historyCount})</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between py-1 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <Clock size={13} className="text-slate-300" />
                <span>Recent Verifications</span>
              </div>
              <span className="text-[11px] text-slate-400">No prior scans in this session</span>
            </div>
          )}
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

        <div className="flex items-center gap-2">
          {historyCount > 0 && (
            <button
              type="button"
              onClick={onOpenHistory}
              title="Open full history drawer"
              className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md cursor-pointer transition-colors shadow-2xs font-medium"
            >
              <Clock size={11} className="text-slate-400" />
              <span>History ({historyCount})</span>
            </button>
          )}
          <span className="text-[11px] font-mono text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
            Live
          </span>
        </div>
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
