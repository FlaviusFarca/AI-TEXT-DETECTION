import React, { useState } from "react";
import { Download, Copy, Check, FileText, Code, Share2 } from "lucide-react";
import type { DetectionResult } from "../../types";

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
  const [copiedType, setCopiedType] = useState<"json" | "md" | null>(null);

  const probAi = result.prob_ai || 0;
  const probHuman = result.prob_human || 0;
  const isAi = probAi >= threshold;
  const numChunks = result.num_chunks || 1;
  const flagged = result.high_ai_segments?.length || 0;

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

  const modelKey = result.model_key ? result.model_key.toUpperCase() : "V2";

  const handleCopyJSON = () => {
    const jsonStr = JSON.stringify(result, null, 2);
    navigator.clipboard.writeText(jsonStr);
    setCopiedType("json");
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleCopyMarkdown = () => {
    const verdict = result.label === "Mixed Origin" ? "Mixed Origin" : isAi ? "AI-Generated" : "Human-Written";
    const md = `### TextScan Forensics Analysis Report
- **Model:** RoBERTa ${modelKey}
- **Verdict:** ${verdict} (${confidence})
- **AI Probability:** ${probAi.toFixed(1)}%
- **Human Probability:** ${probHuman.toFixed(1)}%
- **Analyzed Fragments:** ${numChunks} (${flagged} flagged >= ${threshold}% threshold)
- **Timestamp:** ${new Date().toISOString()}`;
    navigator.clipboard.writeText(md);
    setCopiedType("md");
    setTimeout(() => setCopiedType(null), 2000);
  };

  const accentBorder =
    result.label === "Mixed Origin"
      ? "border-l-[3px] border-l-amber-500"
      : isAi
      ? "border-l-[3px] border-l-[#BE123C]"
      : "border-l-[3px] border-l-[#0B2C6B]";

  return (
    <div className={`bg-white border border-slate-200/80 ${accentBorder} rounded-2xl p-5 sm:p-6 flex flex-col gap-4.5 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 shadow-sm`}>
      {/* Top: Model key + status chip */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1.5">
          <span className="text-[#0B2C6B] font-mono text-xs font-bold leading-none select-none">+</span>
          <span className="text-[10px] font-mono font-bold text-[#0B2C6B] uppercase tracking-widest">
            {result.model || `RoBERTa ${modelKey}`}
          </span>
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
            result.label === "Mixed Origin"
              ? "bg-amber-50 text-amber-800 border-amber-200/80"
              : isAi
              ? "bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]"
              : "bg-[#F0F4FA] text-[#0B2C6B] border-[#0B2C6B]/20"
          }`}
        >
          {result.label === "Mixed Origin" ? "Mixed Origin" : isAi ? "AI-Generated" : "Human-Written"}
        </span>
      </div>

      {/* Primary metric — Large neutral number centered */}
      <div className="text-center py-2">
        <div className="font-display text-5xl sm:text-6xl font-black text-[#0A192F] tracking-tight leading-none tabular-nums">
          {probAi.toFixed(1)}<span className="text-3xl font-bold text-[#64748B]">%</span>
        </div>
        <div className="text-xs text-[#475569] font-medium mt-2 leading-tight">
          Probability of AI Origin &nbsp;·&nbsp; <span className="text-[#64748B] font-semibold">{confidence}</span>
        </div>
      </div>

      {/* Progress bar with mono labels */}
      <div className="space-y-1.5">
        <div className="relative h-2.5 sm:h-3 w-full bg-slate-100/90 rounded-full overflow-hidden p-0.5 border border-slate-200/40 shadow-inner">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out shadow-xs ${
              result.label === "Mixed Origin" ? "bg-amber-500" : isAi ? "bg-[#BE123C]" : "bg-[#0B2C6B]"
            }`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-xs font-mono text-[#64748B]">
          <span>AI <span className="text-[#0A192F] font-semibold">{probAi.toFixed(1)}%</span></span>
          <span>Human <span className="text-[#0A192F] font-semibold">{probHuman.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* Fragment overview note (Directional Inset) */}
      <div className="bg-[#F8FAFC] border-y border-r border-[#E2E8F0] border-l-2 border-l-[#0B2C6B] rounded-r-lg p-2.5 text-xs text-[#334155] leading-relaxed flex items-center justify-between">
        <span>
          Analyzed across <strong className="text-[#0A192F]">{numChunks}</strong> fragment{numChunks > 1 ? "s" : ""}.
          {flagged > 0 ? ` ${flagged} flagged \u2265 ${threshold}% threshold.` : " No fragments exceeded threshold."}
        </span>
      </div>

      {/* Personality Separator: Dashed Line with Centered Mono Label */}
      <div className="relative py-1 select-none">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-dashed border-slate-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-2.5 font-mono text-[9px] font-medium tracking-[0.16em] uppercase text-[#64748B]">
            FORENSIC AUDIT ACTIONS
          </span>
        </div>
      </div>

      {/* Action Buttons: PDF Download + Share & Verify + Academic Exports (JSON / Markdown) */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {onDownloadPDF && (
            <button
              onClick={onDownloadPDF}
              className="w-full bg-[#0B2C6B] hover:bg-[#071E4A] active:scale-[0.98] text-white text-xs font-semibold py-2.5 px-3 rounded-xl transition-all duration-150 flex items-center justify-center gap-1.5 shadow-[0_4px_16px_rgba(11,44,107,0.3)] hover:shadow-[0_6px_22px_rgba(11,44,107,0.4)] cursor-pointer"
            >
              <Download size={14} /> Download Signed PDF Report
            </button>
          )}
          {onShare && (
            <button
              onClick={onShare}
              className="w-full bg-white hover:bg-slate-50 text-[#0A192F] border border-slate-200/80 hover:border-[#0B2C6B] active:scale-[0.98] text-xs font-semibold py-2.5 px-3 rounded-xl transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Share2 size={14} /> Share &amp; Verify
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleCopyMarkdown}
            className="bg-white hover:bg-slate-50 border border-slate-200/80 text-[#475569] hover:text-[#0A192F] text-[11px] font-medium py-1.5 px-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] shadow-2xs"
            title="Copy Markdown Summary to Clipboard"
          >
            {copiedType === "md" ? <Check size={13} className="text-emerald-600" /> : <FileText size={13} />}
            {copiedType === "md" ? "Copied MD" : "Copy Markdown"}
          </button>
          <button
            onClick={handleCopyJSON}
            className="bg-white hover:bg-slate-50 border border-slate-200/80 text-[#475569] hover:text-[#0A192F] text-[11px] font-medium py-1.5 px-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] shadow-2xs"
            title="Copy JSON Payload to Clipboard"
          >
            {copiedType === "json" ? <Check size={13} className="text-emerald-600" /> : <Code size={13} />}
            {copiedType === "json" ? "Copied JSON" : "Copy JSON"}
          </button>
        </div>
      </div>
    </div>
  );
}
