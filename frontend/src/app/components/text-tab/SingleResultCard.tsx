import React, { useState } from "react";
import Image from "next/image";
import { Download, X, Share2 } from "lucide-react";
import type { DetectionResult, LinguisticsData } from "../../types";
import { calculateConfidence } from "../../utils/confidence";
import { getVerdictStyles } from "../../utils/semanticColors";
import { ASSET_PATHS } from "../../utils/assets";
import { useLanguage } from "../../context/LanguageContext";

interface SingleResultCardProps {
  result: DetectionResult;
  threshold?: number;
  onDownloadPDF?: () => void;
  onShare?: () => void;
  linguistics?: LinguisticsData;
}

export function SingleResultCard({
  result,
  threshold = 50,
  onDownloadPDF,
  onShare,
  linguistics,
}: SingleResultCardProps) {
  const { t } = useLanguage();
  const [isWarningDismissed, setIsWarningDismissed] = useState(false);
  const probAi = result.prob_ai || 0;
  const probHuman = result.prob_human || 0;
  const numChunks = result.num_chunks || 1;

  // Unified confidence calibrated by both sample length and statistical margin
  const { confidence } = calculateConfidence(probAi, result.all_segments);

  // Model key and logo
  const rawKey = (result.model_key || "v2").toLowerCase();
  const modelKey = rawKey.toUpperCase();
  const logoSrc =
    rawKey === "v1"
      ? ASSET_PATHS.models.v1
      : ASSET_PATHS.models.v2;

  const modelLabel = result.model || `RoBERTa v2 — Multi-Model`;

  // Unified semantic verdict styling
  const { verdictLabel, badgeClass, leftBorderClass, progressBarClass } = getVerdictStyles(
    result.label,
    probAi,
    threshold
  );

  const langWarningText =
    linguistics?.language_info?.warning ||
    result.language_warning ||
    (linguistics?.language_info?.language ? `Detected: ${linguistics.language_info.language}.` : "Model trained primarily on English text.");

  const isNonEnglish =
    !isWarningDismissed &&
    (linguistics?.language_info?.is_english === false ||
      result.language_info?.is_english === false ||
      Boolean(result.language_warning) ||
      Boolean(linguistics?.language_info?.warning)) &&
    !langWarningText.toLowerCase().includes("'so'") &&
    !langWarningText.toLowerCase().includes("somali");

  return (
    <div
      className={`group bg-white border border-slate-200/80 ${leftBorderClass} rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.06)] transition-all duration-200 flex flex-col gap-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]`}
    >
      {/* ── HEADER: LOGO + MODEL LABEL + VERDICT BADGE ── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg border border-slate-200/80 bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
            <Image
              src={logoSrc}
              alt={modelLabel}
              width={32}
              height={32}
              className="w-full h-full object-contain opacity-85 group-hover:opacity-100 transition-opacity"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-bold text-[#0F172A] truncate" title={modelLabel}>
              {modelLabel}
            </div>
            <div className="text-[10px] text-slate-500 font-normal">
              Model {modelKey}
            </div>
          </div>
        </div>

        <span className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border whitespace-nowrap ${badgeClass}`}>
          {verdictLabel}
        </span>
      </div>

      {/* Language guardrail warning badge */}
      {isNonEnglish && (
        <div
          data-testid="language-warning-badge"
          className="flex items-center justify-between gap-1.5 p-2 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 text-[11px]"
        >
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="text-xs shrink-0">⚠️</span>
            <span className="truncate">
              <strong className="font-semibold">Non-English:</strong> {langWarningText} Accuracy may be reduced.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsWarningDismissed(true)}
            aria-label="Dismiss language warning"
            className="text-amber-700 hover:text-amber-950 p-0.5 hover:bg-amber-100 rounded transition-colors cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* ── SCORE & CONFIDENCE ── */}
      <div className="flex items-baseline justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <div className="font-display text-4xl font-black text-[#0F172A] tracking-tight leading-none tabular-nums">
            {probAi.toFixed(1)}
            <span className="text-2xl font-bold text-[#64748B]">%</span>
          </div>
          <div className="text-xs text-[#475569] font-medium mt-1 leading-tight">
            {t("card.prob_ai_origin")}
          </div>
        </div>

        <div className="text-right shrink-0 max-w-[50%]">
          <div className="font-mono text-[9.5px] text-slate-600 uppercase tracking-wider font-medium">
            {t("card.certainty")}
          </div>
          <div className="text-xs font-semibold text-[#0F172A] mt-0.5 leading-snug" title={confidence}>
            {confidence}
          </div>
        </div>
      </div>

      {/* ── PROGRESS BAR ── */}
      <div className="space-y-1.5">
        <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/40">
          <div
            className={`h-full rounded-full transition-all duration-500 shadow-xs ${progressBarClass}`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-xs font-mono text-slate-600">
          <span>AI <strong className="text-[#0F172A]">{probAi.toFixed(1)}%</strong></span>
          <span>Human <strong className="text-[#0F172A]">{probHuman.toFixed(1)}%</strong></span>
        </div>
      </div>

      {/* ── FOOTER: CHUNKS + AUDIT REPORT ACTION ── */}
      <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
        <span className="text-slate-600 font-mono text-[11px]">
          {numChunks} {numChunks === 1 ? t("card.fragment") : t("card.fragments")} {t("card.evaluated")}
        </span>

        <div className="flex items-center gap-1.5">
          {onShare && (
            <button
              onClick={onShare}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-900 text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              title={`Share analysis for ${modelLabel}`}
            >
              <Share2 size={13} className="text-slate-400" />
              <span>{t("card.share")}</span>
            </button>
          )}

          {onDownloadPDF && (
            <button
              onClick={onDownloadPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-900 text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              title={`Download official forensic PDF for ${modelLabel}`}
            >
              <Download size={13} className="text-slate-400" />
              <span>{t("card.export")}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
