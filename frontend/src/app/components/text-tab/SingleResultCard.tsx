import React, { useState } from "react";
import { Download, Check, FileText, Code, Share2 } from "lucide-react";
import type { DetectionResult } from "../../types";
import { calculateConfidence } from "../../utils/confidence";
import { getVerdictStyles } from "../../utils/semanticColors";
import { useLanguage } from "../../context/LanguageContext";

interface SingleResultCardProps {
  result: DetectionResult;
  threshold: number;
  onDownloadPDF?: () => void;
  onShare?: () => void;
}

export function SingleResultCard({
  result,
  threshold,
  onDownloadPDF,
  onShare,
}: SingleResultCardProps) {
  const { t } = useLanguage();
  const [copiedType, setCopiedType] = useState<"json" | "md" | null>(null);

  const probAi = result.prob_ai || 0;
  const probHuman = result.prob_human || 0;
  const numChunks = result.num_chunks || 1;
  const flagged = result.high_ai_segments?.length || 0;

  // Unified confidence calibrated by both sample length and statistical margin
  const { confidence } = calculateConfidence(probAi, result.all_segments);

  // Unified semantic verdict styling (consistent border-l-4 and colors)
  const { verdictLabel, badgeClass, leftBorderClass, progressBarClass } = getVerdictStyles(
    result.label,
    probAi,
    threshold
  );

  const modelKey = result.model_key ? result.model_key.toUpperCase() : "V2";

  const handleCopyJSON = () => {
    const jsonStr = JSON.stringify(result, null, 2);
    navigator.clipboard.writeText(jsonStr);
    setCopiedType("json");
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleCopyMarkdown = () => {
    const md = `### TextScan Forensics Analysis Report
- **Model:** RoBERTa ${modelKey}
- **Verdict:** ${verdictLabel} (${confidence})
- **AI Probability:** ${probAi.toFixed(1)}%
- **Human Probability:** ${probHuman.toFixed(1)}%
- **Analyzed Fragments:** ${numChunks} (${flagged} flagged >= ${threshold}% threshold)
- **Timestamp:** ${new Date().toISOString()}`;
    navigator.clipboard.writeText(md);
    setCopiedType("md");
    setTimeout(() => setCopiedType(null), 2000);
  };

  return (
    <div className={`bg-white border border-slate-200/80 ${leftBorderClass} rounded-2xl p-5 sm:p-6 flex flex-col gap-4.5 hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.06)] transition-all duration-200 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]`}>
      {/* Top: Model key + status chip */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 font-mono text-xs font-bold leading-none select-none">+</span>
          <span className="text-[10px] font-mono font-medium text-slate-500 uppercase tracking-widest">
            {result.model || `RoBERTa ${modelKey}`}
          </span>
        </div>
        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${badgeClass}`}>
          {verdictLabel}
        </span>
      </div>

      {/* Primary metric — Large neutral number centered */}
      <div className="text-center py-2">
        <div className="font-display text-5xl sm:text-6xl font-black text-slate-900 tracking-tight leading-none tabular-nums">
          {probAi.toFixed(1)}<span className="text-3xl font-bold text-slate-400">%</span>
        </div>
        <div className="text-xs text-slate-500 font-medium mt-2 leading-tight">
          {t("card.prob_ai_origin")} &nbsp;·&nbsp; <span className="text-slate-700 font-semibold">{confidence}</span>
        </div>
      </div>

      {/* Progress bar with mono labels & 50% midpoint boundary */}
      <div className="space-y-1.5">
        <div className="relative h-2.5 sm:h-3 w-full bg-slate-100/90 rounded-full overflow-hidden p-0.5 border border-slate-200/60 shadow-inner">
          {/* Subtle 50% decision boundary notch */}
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-slate-300/80 z-10 pointer-events-none" />
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out shadow-xs ${progressBarClass}`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-xs font-mono tabular-nums text-slate-500">
          <span>AI <span className="text-slate-900 font-semibold">{probAi.toFixed(1)}%</span></span>
          <span className="text-[10px] text-slate-400 select-none">50% BOUNDARY</span>
          <span>Human <span className="text-slate-900 font-semibold">{probHuman.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* Fragment overview note (Directional Inset) */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs text-slate-600 leading-relaxed flex items-center justify-between">
        <span>
          {t("card.analyzed_across")} <strong className="text-slate-900 font-semibold">{numChunks}</strong> {numChunks === 1 ? t("card.fragment") : t("card.fragments")}.
          {flagged > 0 ? (
            <span className="text-rose-600 font-medium ml-1">
              {flagged} {flagged === 1 ? "chunk" : "chunks"} exceeded {threshold}% AI probability.
            </span>
          ) : (
            <span className="text-slate-500 ml-1">{t("card.no_threshold")}</span>
          )}
        </span>
      </div>

      {/* Bottom Actions: Official PDF Report + Secondary Actions */}
      <div className="pt-2 border-t border-slate-100 space-y-2">
        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium text-center select-none">
          {t("card.actions")}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {onDownloadPDF && (
            <button
              onClick={onDownloadPDF}
              className="flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white py-2.5 px-4 rounded-xl text-xs font-medium shadow-xs hover:shadow transition-all duration-150 cursor-pointer active:scale-[0.98] border border-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              <Download size={14} className="text-slate-300" />
              <span>{t("action.download_pdf")}</span>
            </button>
          )}

          {onShare && (
            <button
              onClick={onShare}
              className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200/90 hover:border-slate-300 py-2.5 px-4 rounded-xl text-xs font-medium shadow-2xs transition-all duration-150 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              <Share2 size={13} className="text-slate-500" />
              <span>{t("action.share")}</span>
            </button>
          )}
        </div>

        {/* JSON / Markdown Export Row */}
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            onClick={handleCopyMarkdown}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#0F172A] py-1 px-2.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
            title="Copy report as formatted Markdown"
          >
            {copiedType === "md" ? <Check size={13} className="text-emerald-600" /> : <FileText size={13} />}
            <span>{copiedType === "md" ? "Copied MD" : "Copy Markdown"}</span>
          </button>
          <span className="text-slate-300">|</span>
          <button
            onClick={handleCopyJSON}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#0F172A] py-1 px-2.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
            title="Copy full forensic payload as JSON"
          >
            {copiedType === "json" ? <Check size={13} className="text-emerald-600" /> : <Code size={13} />}
            <span>{copiedType === "json" ? "Copied JSON" : "Copy JSON"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
