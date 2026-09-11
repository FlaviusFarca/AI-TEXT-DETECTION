import React, { useState } from "react";
import { Download, Check, FileText, Code, Share2 } from "lucide-react";
import type { DetectionResult, LinguisticsData } from "../../types";
import { calculateConfidence } from "../../utils/confidence";
import { getVerdictStyles } from "../../utils/semanticColors";
import { useLanguage } from "../../context/LanguageContext";

interface SingleResultCardProps {
  result: DetectionResult;
  threshold: number;
  onDownloadPDF?: () => void;
  onShare?: () => void;
  linguistics?: LinguisticsData;
}

export function SingleResultCard({
  result,
  threshold,
  onDownloadPDF,
  onShare,
  linguistics,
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

  // SVG Donut Chart parameters
  const size = 120;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2; // 55
  const circumference = 2 * Math.PI * radius; // ~345.575
  const strokeDashoffset = circumference - (probAi / 100) * circumference;

  // Gauge color based on verdict
  const gaugeColor =
    verdictLabel === "Human-Written" || probAi < threshold / 2
      ? "#10B981" // emerald-500
      : verdictLabel === "Mixed Origin" || (probAi >= threshold / 2 && probAi < threshold)
      ? "#F59E0B" // amber-500
      : "#EF4444"; // red-500

  const handleCopyJSON = async () => {
    try {
      const jsonStr = JSON.stringify(result, null, 2);
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(jsonStr);
        setCopiedType("json");
        setTimeout(() => setCopiedType(null), 2000);
      }
    } catch {
      // Clipboard write failed or permission denied
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      const md = `### TextScan Forensics Analysis Report
- **Model:** RoBERTa ${modelKey}
- **Verdict:** ${verdictLabel} (${confidence})
- **AI Probability:** ${probAi.toFixed(1)}%
- **Human Probability:** ${probHuman.toFixed(1)}%
- **Analyzed Fragments:** ${numChunks} (${flagged} flagged >= ${threshold}% threshold)
- **Timestamp:** ${result.timestamp || new Date().toISOString()}`;
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(md);
        setCopiedType("md");
        setTimeout(() => setCopiedType(null), 2000);
      }
    } catch {
      // Clipboard write failed or permission denied
    }
  };

  const isNonEnglish =
    linguistics?.language_info?.is_english === false ||
    result.language_info?.is_english === false ||
    Boolean(result.language_warning) ||
    Boolean(linguistics?.language_info?.warning);

  const langWarningText =
    linguistics?.language_info?.warning ||
    result.language_warning ||
    (linguistics?.language_info?.language ? `Detected: ${linguistics.language_info.language}.` : "Model trained primarily on English text.");

  return (
    <div className={`bg-white border border-slate-200/80 ${leftBorderClass} rounded-2xl p-5 flex flex-col gap-4 shadow-sm`}>
      {/* Top: Model key + status chip */}
      <div className="flex justify-between items-center">
        <span className="text-xs font-medium text-slate-500">
          {result.model || `RoBERTa ${modelKey}`}
        </span>
        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${badgeClass}`}>
          {verdictLabel}
        </span>
      </div>

      {/* Language guardrail warning badge */}
      {isNonEnglish && (
        <div
          data-testid="language-warning-badge"
          className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs"
        >
          <span className="text-sm shrink-0">⚠️</span>
          <div className="leading-tight">
            <span className="font-semibold">Non-English Language Detected:</span>{" "}
            <span>{langWarningText} Accuracy may be reduced.</span>
          </div>
        </div>
      )}

      {/* Primary metric — Circular SVG Donut Gauge Chart */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-5 py-2">
        {/* SVG Donut Chart */}
        <div className="relative w-[116px] h-[116px] shrink-0 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
            {/* Track */}
            <circle
              cx="60"
              cy="60"
              r={radius}
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            {/* Progress */}
            <circle
              cx="60"
              cy="60"
              r={radius}
              stroke={gaugeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out"
            />
          </svg>
          {/* Centered Score in Donut */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none">
            <span className="font-display text-2xl sm:text-3xl font-black text-slate-900 tracking-tight tabular-nums leading-none">
              {probAi.toFixed(1)}<span className="text-sm font-bold text-slate-400">%</span>
            </span>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-1">
              AI Index
            </span>
          </div>
        </div>

        {/* Telemetry Details */}
        <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {t("card.prob_ai_origin")} &nbsp;·&nbsp;{" "}
              <span className="text-slate-800 font-semibold">{confidence}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Calibrated statistical certainty across chunks
            </div>
          </div>

          {/* Linear Progress Bar for distribution */}
          <div className="space-y-1">
            <div className="relative h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/40">
              <div
                className={`h-full rounded-full transition-all duration-500 shadow-xs ${progressBarClass}`}
                style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[10.5px] font-mono tabular-nums text-slate-500">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                <span>AI <strong className="text-slate-900">{probAi.toFixed(1)}%</strong></span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Human <strong className="text-slate-900">{probHuman.toFixed(1)}%</strong></span>
              </span>
            </div>
          </div>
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
              className="flex items-center justify-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs hover:shadow transition-all cursor-pointer active:scale-[0.98]"
            >
              <Download size={13} />
              <span>Download Signed PDF Report</span>
            </button>
          )}

          {onShare && (
            <button
              onClick={onShare}
              className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/80 hover:border-slate-300 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shadow-2xs active:scale-[0.98]"
            >
              <Share2 size={13} className="text-slate-500" />
              <span>Share Analysis</span>
            </button>
          )}
        </div>

        {/* Academic / Raw export */}
        <div className="flex items-center justify-center gap-4 pt-1 text-xs">
          <button
            onClick={handleCopyMarkdown}
            className="text-slate-500 hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
          >
            {copiedType === "md" ? <Check size={12} className="text-emerald-600" /> : <FileText size={12} />}
            <span>{copiedType === "md" ? "Copied Markdown" : "Copy Markdown"}</span>
          </button>
          <span className="text-slate-300">·</span>
          <button
            onClick={handleCopyJSON}
            className="text-slate-500 hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
          >
            {copiedType === "json" ? <Check size={12} className="text-emerald-600" /> : <Code size={12} />}
            <span>{copiedType === "json" ? "Copied JSON" : "Copy JSON"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
