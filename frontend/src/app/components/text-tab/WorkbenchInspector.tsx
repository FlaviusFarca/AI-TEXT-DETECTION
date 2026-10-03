import React from "react";
import Image from "next/image";
import {
  Layers,
  AlignLeft,
  Activity,
} from "lucide-react";
import { SingleResultCard } from "./SingleResultCard";
import { CompareCard } from "./CompareCard";
import { LinguisticsPanel } from "./LinguisticsPanel";
import type { DetectionResult, LinguisticsData, HistoryEntry, InspectorTab } from "../../types";
import { ASSET_PATHS } from "../../utils/assets";

export interface WorkbenchInspectorProps {
  hasDetected: boolean;
  topResult: DetectionResult | null;
  results: DetectionResult[];
  mode: "single" | "compare";
  threshold: number;
  linguistics?: LinguisticsData;
  activeInspectorTab: InspectorTab;
  setActiveInspectorTab: (tab: InspectorTab) => void;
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
  recentHistory: _recentHistory,
  historyCount: _historyCount,
  onOpenHistory: _onOpenHistory,
  onDownloadPDF,
  onShare,
  onSelectHistoryEntry: _onSelectHistoryEntry,
}: WorkbenchInspectorProps) {
  if (!hasDetected) {
    /* ── Clean, Authentic Workspace Standby View ── */
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between min-h-[420px] shadow-[0_1px_3px_rgba(0,0,0,0.03),0_6px_20px_rgba(0,0,0,0.03)]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-md overflow-hidden shrink-0 shadow-2xs">
              <Image
                src={ASSET_PATHS.marks.inspector}
                alt="Analysis Inspector"
                width={20}
                height={20}
                className="w-full h-full object-cover"
              />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Analysis Inspector</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-[11.5px] font-medium text-slate-500">Ready</span>
          </div>
        </div>

        {/* Empty state core prompt */}
        <div className="py-10 my-auto text-center space-y-4">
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
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h4 className="text-sm sm:text-base font-semibold text-slate-900">No text evaluated yet</h4>
            <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
              Enter or paste content in the editor and click Detect to view AI probability, sentence attribution, and stylometrics.
            </p>
          </div>
        </div>

        {/* Utilitarian bottom hint */}
        <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
          <span className="text-[11.5px] text-slate-500">Press shortcut to analyze</span>
          <span className="font-mono text-[10px] text-slate-500 font-medium bg-slate-50 border border-slate-200/80 px-2 py-0.5 rounded-md">
            ⌘/Ctrl + ↵
          </span>
        </div>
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
                onClick={() => setActiveInspectorTab(key as InspectorTab)}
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
                    onShare={() => onShare(r)}
                    linguistics={linguistics}
                  />
                ))}
              </div>
            )}

            {/* Hovered Sentence Telemetry Inset */}
            {hoveredSegment && (
              <div className="mt-3.5 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 animate-in fade-in duration-150 space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#4F46E5] flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-xs overflow-hidden shrink-0 shadow-2xs">
                      <Image
                        src={ASSET_PATHS.marks.blueprint}
                        alt="Sentence Inspection"
                        width={14}
                        height={14}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span>Inspecting Sentence #{hoveredSegment.idx + 1}</span>
                  </span>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                      hoveredSegment.is_data
                        ? "bg-slate-200 text-slate-700"
                        : hoveredSegment.prob >= threshold
                        ? "bg-rose-100 text-rose-800"
                        : hoveredSegment.prob >= threshold * 0.7
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {hoveredSegment.is_data ? "Data" : `${hoveredSegment.prob.toFixed(1)}% AI`}
                  </span>
                </div>
                <p className="text-xs text-slate-700 italic line-clamp-2">
                  &ldquo;{hoveredSegment.text}&rdquo;
                </p>
              </div>
            )}
          </>
        )}

        {activeInspectorTab === "sentences" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-900">
                Sentence Directory ({topResult?.all_segments?.length || 0})
              </div>
              <span className="text-[10.5px] text-slate-400 font-mono">
                Click to inspect
              </span>
            </div>

            {/* Active Hover Telemetry Card */}
            {hoveredSegment && (
              <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80 space-y-1.5 text-xs shadow-2xs">
                <div className="flex items-center justify-between font-semibold text-[#4F46E5]">
                  <span className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-xs overflow-hidden shrink-0 shadow-2xs">
                      <Image
                        src={ASSET_PATHS.marks.blueprint}
                        alt="Sentence Inspection"
                        width={14}
                        height={14}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span>Sentence #{hoveredSegment.idx + 1}</span>
                  </span>
                  <span
                    className={`font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded ${
                      hoveredSegment.is_data
                        ? "bg-slate-200 text-slate-700"
                        : hoveredSegment.prob >= threshold
                        ? "bg-rose-100 text-rose-800"
                        : hoveredSegment.prob >= threshold * 0.7
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {hoveredSegment.is_data ? "Data" : `${hoveredSegment.prob.toFixed(1)}% AI`}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-700 italic line-clamp-2">
                  &ldquo;{hoveredSegment.text}&rdquo;
                </p>
              </div>
            )}

            <div className="space-y-1.5 max-h-[440px] overflow-y-auto pr-0.5">
              {topResult?.all_segments && topResult.all_segments.length > 0 ? (
                topResult.all_segments.map((seg, idx) => {
                  const isHovered = hoveredSegment?.idx === idx;
                  const isAi = !seg.is_data && seg.ai_prob >= threshold;
                  const isBorderline =
                    !seg.is_data && seg.ai_prob >= threshold * 0.7 && seg.ai_prob < threshold;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setHoveredSegment(
                          isHovered
                            ? null
                            : { text: seg.text, prob: seg.ai_prob, is_data: !!seg.is_data, idx }
                        )
                      }
                      onMouseEnter={() =>
                        setHoveredSegment({
                          text: seg.text,
                          prob: seg.ai_prob,
                          is_data: !!seg.is_data,
                          idx,
                        })
                      }
                      className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 text-xs ${
                        isHovered
                          ? "bg-indigo-50/80 border-indigo-300 ring-1 ring-indigo-300 shadow-2xs"
                          : "bg-slate-50/60 hover:bg-slate-100/80 border-slate-200/70"
                      }`}
                    >
                      <div className="min-w-0 flex-1 flex items-baseline gap-2">
                        <span className="font-mono text-[10px] font-semibold text-slate-500 shrink-0">
                          #{idx + 1}
                        </span>
                        <span className="truncate text-slate-700 text-[11.5px]">
                          {seg.text}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-md ${
                          seg.is_data
                            ? "bg-slate-200 text-slate-700"
                            : isAi
                            ? "bg-rose-100 text-rose-800"
                            : isBorderline
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {seg.is_data ? "Data" : `${seg.ai_prob.toFixed(0)}%`}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="text-xs text-slate-400 text-center py-6">
                  No sentence segmentation available.
                </div>
              )}
            </div>
          </div>
        )}

        {activeInspectorTab === "linguistics" && (
          <LinguisticsPanel linguistics={linguistics} />
        )}
      </div>
    </div>
  );
}
