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
  const numChunks = result.num_chunks || 1;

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

  // Model key and logo
  const rawKey = (result.model_key || "v2").toLowerCase();
  const modelKey = rawKey.toUpperCase();
  const logoSrc =
    rawKey === "v1"
      ? "/brand/model_v1.png"
      : rawKey === "rf"
      ? "/brand/model_rf.png"
      : "/brand/model_v2.png";

  const accentBorder =
    result.label === "Mixed Origin"
      ? "border-l-[3px] border-l-amber-500"
      : isAi
      ? "border-l-[3px] border-l-red-500"
      : "border-l-[3px] border-l-emerald-500";

  const verdictLabel =
    result.label === "Mixed Origin"
      ? "Mixed Origin"
      : isAi
      ? "AI-Generated"
      : "Human-Written";

  return (
    <div
      className={`group bg-white border border-slate-200/80 ${accentBorder} rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.06)] transition-all duration-200 flex flex-col gap-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]`}
    >
      {/* ── HEADER: LOGO + MODEL LABEL + VERDICT BADGE ── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg border border-slate-200/80 bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
            <img src={logoSrc} alt={modelLabel} className="w-full h-full object-contain opacity-85 group-hover:opacity-100 transition-opacity" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0F172A] truncate" title={modelLabel}>
              {modelLabel}
            </div>
            <div className="font-mono text-[9.5px] text-[#64748B] tracking-wider uppercase">
              Engine // {modelKey}
            </div>
          </div>
        </div>

        <span
          className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
            result.label === "Mixed Origin"
              ? "bg-amber-50 text-amber-800 border-amber-200/80"
              : isAi
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200"
          }`}
        >
          {verdictLabel}
        </span>
      </div>

      {/* ── SCORE & CONFIDENCE ── */}
      <div className="flex items-baseline justify-between gap-2 pt-0.5">
        <div>
          <div className="font-display text-4xl font-black text-[#0F172A] tracking-tight leading-none tabular-nums">
            {probAi.toFixed(1)}
            <span className="text-2xl font-bold text-[#64748B]">%</span>
          </div>
          <div className="text-xs text-[#475569] font-medium mt-1 leading-tight">
            Probability of AI Origin
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono text-[9.5px] text-[#64748B] uppercase tracking-wider">
            Certainty
          </div>
          <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
            {confidence}
          </div>
        </div>
      </div>

      {/* ── PRECISION DUAL-TRACK PROGRESS BAR ── */}
      <div className="space-y-1.5">
        <div className="relative h-2.5 sm:h-3 w-full bg-slate-100/90 rounded-full overflow-hidden p-0.5 border border-slate-200/40 shadow-inner">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out shadow-xs ${
              result.label === "Mixed Origin"
                ? "bg-amber-500"
                : isAi
                ? "bg-red-500"
                : "bg-emerald-500"
            }`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10.5px] font-mono text-[#64748B]">
          <span>
            AI <span className="text-[#0F172A] font-semibold">{probAi.toFixed(1)}%</span>
          </span>
          <span>
            Human <span className="text-[#0F172A] font-semibold">{probHuman.toFixed(1)}%</span>
          </span>
        </div>
      </div>

      {/* ── FOOTER STRIP: FRAGMENT METRICS + EXPORT BUTTON ── */}
      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono text-[#64748B]">
          {numChunks} chunk{numChunks > 1 ? "s" : ""} analyzed
        </span>
        {onDownloadPDF && (
          <button
            onClick={onDownloadPDF}
            className="flex items-center gap-1.5 bg-slate-50/70 hover:bg-[#EFF6FF] border border-slate-200/80 hover:border-[#2563EB]/40 text-[#2563EB] hover:text-[#1D4ED8] text-xs font-semibold px-3 py-1.5 rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-[0.97] shadow-2xs hover:shadow-xs group/btn"
          >
            <Download size={13} className="text-current transition-transform group-hover/btn:-translate-y-0.5" />
            <span>Export</span>
          </button>
        )}
      </div>
    </div>
  );
}
