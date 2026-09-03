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

  return (
    <div className="bg-white border border-[#D5E1F2] rounded-2xl p-6 shadow-xs flex flex-col gap-5">
      {/* Top: Model key + status chip */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#3B49DF] inline-block" />
          <span className="text-[10px] font-mono font-bold text-[#3B49DF] uppercase tracking-widest">
            {result.model || `RoBERTa ${modelKey}`}
          </span>
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
            result.label === "Mixed Origin"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : isAi
              ? "bg-red-50 text-red-800 border-red-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          {result.label === "Mixed Origin" ? "Mixed Origin" : isAi ? "AI-Generated" : "Human-Written"}
        </span>
      </div>

      {/* Primary metric — Large neutral number centered */}
      <div className="text-center py-2">
        <div className="font-display text-6xl font-black text-[#0B1E3B] tracking-tight leading-none tabular-nums">
          {probAi.toFixed(1)}<span className="text-3xl font-bold text-[#64748B]">%</span>
        </div>
        <div className="text-xs text-[#475569] font-medium mt-2 leading-tight">
          Probability of AI Origin &nbsp;·&nbsp; <span className="text-[#64748B] font-semibold">{confidence}</span>
        </div>
      </div>

      {/* Progress bar with mono labels */}
      <div className="space-y-2">
        <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`absolute left-0 top-0 h-full rounded-full transition-all duration-700 ease-out ${
              result.label === "Mixed Origin" ? "bg-amber-400" : isAi ? "bg-red-400" : "bg-emerald-400"
            }`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-xs font-mono text-[#64748B]">
          <span>AI <span className="text-[#0B1E3B] font-semibold">{probAi.toFixed(1)}%</span></span>
          <span>Human <span className="text-[#0B1E3B] font-semibold">{probHuman.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* Fragment overview note */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F5] rounded-xl p-3 text-[11.5px] text-[#475569] leading-relaxed flex items-center justify-between">
        <span>
          Analyzed across <strong>{numChunks}</strong> fragment{numChunks > 1 ? "s" : ""}.
          {flagged > 0 ? ` ${flagged} flagged \u2265 ${threshold}% threshold.` : " No fragments exceeded threshold."}
        </span>
      </div>

      {/* Action Buttons: PDF Download + Share & Verify + Academic Exports (JSON / Markdown) */}
      <div className="pt-2 border-t border-[#E2E8F5] space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {onDownloadPDF && (
            <button
              onClick={onDownloadPDF}
              className="w-full bg-[#3B49DF] hover:bg-[#2F3AB2] active:scale-[0.98] text-white text-xs font-semibold py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Download size={14} /> Download Signed PDF Report
            </button>
          )}
          {onShare && (
            <button
              onClick={onShare}
              className="w-full bg-[#EEF2FF] hover:bg-[#3B49DF] hover:text-white text-[#3B49DF] border border-[#D5E1F2] active:scale-[0.98] text-xs font-semibold py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Share2 size={14} /> Share &amp; Verify
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleCopyMarkdown}
            className="bg-white hover:bg-slate-50 border border-[#D5E1F2] text-[#475569] hover:text-[#0B1E3B] text-[11px] font-medium py-1.5 px-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.98]"
            title="Copy Markdown Summary to Clipboard"
          >
            {copiedType === "md" ? <Check size={13} className="text-emerald-600" /> : <FileText size={13} />}
            {copiedType === "md" ? "Copied MD" : "Copy Markdown"}
          </button>
          <button
            onClick={handleCopyJSON}
            className="bg-white hover:bg-slate-50 border border-[#D5E1F2] text-[#475569] hover:text-[#0B1E3B] text-[11px] font-medium py-1.5 px-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.98]"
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
