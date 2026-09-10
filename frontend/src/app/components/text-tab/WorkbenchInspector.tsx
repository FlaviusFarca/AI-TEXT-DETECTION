import React, { useState } from "react";
import {
  ArrowRight,
  Clock,
  ChevronDown,
  ShieldCheck,
  Cpu,
  Layers,
  AlignLeft,
  Activity,
  Database,
  Sliders,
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
  const [isRecentOpen, setIsRecentOpen] = useState(false);

  if (!hasDetected) {
    /* ── High-End Diagnostic HUD (Idle State) ── */
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.02),0_6px_24px_rgba(0,0,0,0.04)] p-5 sm:p-6 flex flex-col justify-between min-h-[420px] transition-all relative overflow-hidden">
        {/* Subtle decorative ambient backdrop */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-indigo-50/40 via-purple-50/20 to-transparent rounded-full blur-2xl pointer-events-none -mr-20 -mt-20" />

        <div className="space-y-5 relative z-10">
          {/* Header & Live Status Badge */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs border border-slate-800">
                <ShieldCheck size={18} className="text-indigo-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight">Forensic Analysis Studio</h3>
                  <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold border border-slate-200/60">
                    Engine v2.1
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-500 font-normal">Multi-Model AI Text Verification &amp; Forensics</p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70 shadow-2xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="font-medium">Studio Ready</span>
            </div>
          </div>

          {/* Model & Diagnostic Capabilities Deck */}
          <div className="grid grid-cols-1 gap-2.5">
            {/* Capability 1: Multi-Model Neural Ensembles */}
            <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 hover:border-slate-300 hover:bg-slate-50 transition-all flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-indigo-600 shrink-0 mt-0.5 shadow-2xs">
                <Cpu size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-900">Neural RoBERTa Ensembles</h4>
                  <span className="font-mono text-[9px] text-indigo-600 font-semibold bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                    V1 · V2 Loaded
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-500 leading-relaxed mt-0.5">
                  Dual transformer models calibrated across ChatGPT, Claude, LLaMA, Gemini, and human corpora.
                </p>
              </div>
            </div>

            {/* Capability 2: Stylometric & Linguistic Forensics */}
            <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 hover:border-slate-300 hover:bg-slate-50 transition-all flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-blue-600 shrink-0 mt-0.5 shadow-2xs">
                <Activity size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-900">Stylometric Random Forest</h4>
                  <span className="font-mono text-[9px] text-blue-600 font-semibold bg-blue-50 border border-blue-100 px-1.5 py-0.5 rounded">
                    18 Vector Metrics
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-500 leading-relaxed mt-0.5">
                  Explainable AI scoring sentence burstiness, vocabulary repetition (TTR), and syntactic readability (ARI).
                </p>
              </div>
            </div>

            {/* Capability 3: Zero-Retention Privacy */}
            <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 hover:border-slate-300 hover:bg-slate-50 transition-all flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-emerald-600 shrink-0 mt-0.5 shadow-2xs">
                <Database size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-900">Zero Retention Ephemeral RAM</h4>
                  <span className="font-mono text-[9px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
                    GDPR Art. 13
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-500 leading-relaxed mt-0.5">
                  Evaluated in volatile memory. Full text is never persisted; only SHA-256 cryptographic hashes are recorded.
                </p>
              </div>
            </div>
          </div>

          {/* Decision Boundary Spectrum Bar */}
          <div className="p-3 rounded-xl bg-slate-50/50 border border-slate-200/60 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-slate-600 flex items-center gap-1.5">
                <Sliders size={12} className="text-slate-400" />
                <span>Forensic Decision Spectrum</span>
              </span>
              <span className="font-mono text-[10px] text-slate-500">Threshold: {threshold}%</span>
            </div>
            <div className="relative h-2 w-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 rounded-full shadow-inner opacity-80">
              {/* Midpoint marker */}
              <div
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-2 border-slate-800 rounded-full shadow-xs"
                style={{ left: `calc(${threshold}% - 6px)` }}
                title={`Configured decision threshold: ${threshold}%`}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
              <span>0% Human Prose</span>
              <span className="text-amber-600 font-medium">Mixed Origin</span>
              <span>100% Synthetic AI</span>
            </div>
          </div>
        </div>

        {/* On-Demand Collapsible Recent Verifications Tray */}
        <div className="mt-5 pt-4 border-t border-slate-100 relative z-10">
          {isMounted && recentHistory.length > 0 ? (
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
                      {isRecentOpen ? "Click to collapse audit records" : "Click to view recent scans"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <span>{isRecentOpen ? "Close" : "View"}</span>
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
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.02),0_6px_24px_rgba(0,0,0,0.04)] overflow-hidden flex flex-col">
      {/* Segmented Inspector Dock Tabs Header */}
      <div className="px-4 py-2.5 border-b border-slate-100/90 flex items-center justify-between bg-slate-50/70">
        <div role="tablist" aria-label="Inspection panels" className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-xl">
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
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 cursor-pointer ${
                  isActive
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                }`}
              >
                <Icon size={13} className={isActive ? "text-[#4F46E5]" : "text-slate-400"} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono font-semibold text-slate-500 uppercase tracking-wider bg-white border border-slate-200/80 px-2 py-0.5 rounded-md shadow-2xs">
            {topResult?.model ? topResult.model.split(" ")[0].toUpperCase() : "ROBERTA"} · LIVE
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
