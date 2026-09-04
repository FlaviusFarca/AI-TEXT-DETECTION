import React from "react";
import { Download } from "lucide-react";
import type { DetectionResult } from "../../types";

interface CompareCardProps {
  result: DetectionResult;
  modelLabel: string;
  onDownloadPDF?: () => void;
}

export function CompareCard({
  result,
  modelLabel,
  onDownloadPDF,
}: CompareCardProps) {
  const probAi = result.prob_ai || 0;
  const probHuman = result.prob_human || 0;
  const isAi = probAi >= 50;

  // Confidence calibrated by both sample length and statistical margin
  const totalWords = result.all_segments?.reduce((acc, s) => acc + (s.text ? s.text.trim().split(/\s+/).length : 0), 0) || 0;
  let confidence = "Moderate Confidence";
  if (totalWords > 0 && totalWords < 40) {
    confidence = "Low Confidence (Short Sample)";
  } else if (probAi >= 75 || probAi <= 25) {
    confidence = "High Confidence";
  } else if (probAi >= 60 || probAi <= 40) {
    confidence = "Moderate Confidence";
  } else {
    confidence = "Borderline Confidence";
  }

  // Model key abbreviation for the top badge
  const modelKey = result.model_key ? result.model_key.toUpperCase() : "—";

  const accentBorder =
    result.label === "Mixed Origin"
      ? "border-l-amber-500"
      : isAi
      ? "border-l-rose-600"
      : "border-l-emerald-600";

  return (
    <div className={`bg-white border border-[#CBD5E1] border-l-4 ${accentBorder} rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col gap-3.5`}>

      {/* ── Row 1: Model key — centered ── */}
      <div className="flex items-center justify-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-[#0052CC] inline-block" />
        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#0052CC]">
          {modelKey}
        </span>
      </div>

      {/* ── Row 2: Primary metric — always AI probability, centered ── */}
      <div className="text-center py-0.5">
        <div className="font-display text-4xl sm:text-5xl font-black text-[#0F172A] tracking-tight leading-none tabular-nums">
          {probAi.toFixed(1)}<span className="text-2xl sm:text-3xl font-bold text-[#64748B]">%</span>
        </div>
        <div className="text-xs text-[#475569] font-medium mt-1.5 leading-tight">
          Probability of AI Origin &nbsp;·&nbsp; <span className="text-[#64748B] font-semibold">{confidence}</span>
        </div>
      </div>

      {/* ── Row 3: Thin progress bar with end labels ── */}
      <div className="space-y-1.5">
        <div className="relative h-2 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`absolute left-0 top-0 h-full rounded-full transition-all duration-700 ease-out ${
              result.label === "Mixed Origin" ? "bg-amber-500" : isAi ? "bg-rose-500" : "bg-emerald-500"
            }`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10.5px] font-mono text-[#64748B]">
          <span>AI <span className="text-[#0F172A] font-semibold">{probAi.toFixed(1)}%</span></span>
          <span>Human <span className="text-[#0F172A] font-semibold">{probHuman.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-[#E2E8F0]" />

      {/* ── Row 4: Model name (secondary) + export link ── */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#475569] font-normal truncate leading-tight" title={modelLabel}>
          {modelLabel}
        </span>
        {onDownloadPDF && (
          <button
            onClick={onDownloadPDF}
            className="flex items-center gap-1 text-[11px] font-medium text-[#0052CC] hover:text-[#0040A8] hover:underline cursor-pointer transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
          >
            <Download size={12} />
            Export
          </button>
        )}
      </div>

    </div>
  );
}
