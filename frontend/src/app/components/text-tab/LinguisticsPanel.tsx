import React from "react";
import type { DetectionResponse } from "../../types";

interface LinguisticsPanelProps {
  linguistics?: DetectionResponse["linguistics"];
}

export function LinguisticsPanel({ linguistics }: LinguisticsPanelProps) {
  if (!linguistics) return null;

  const wps = linguistics.wps ?? linguistics.words_per_sentence;
  const ari = linguistics.ari ?? linguistics.ari_score;
  const ttr = linguistics.ttr ?? linguistics.type_token_ratio;
  const formalPct = linguistics.formal_pct ?? linguistics.formal_suffixes_pct;

  return (
    <div className="space-y-4">
      <div>
        <div className="font-display text-lg font-bold text-[#0B1E3B]">
          Stylistic &amp; Linguistic Insights (Explainable AI)
        </div>
        <p className="text-xs text-[#52637D] mt-0.5">
          Empirical stylometric metrics compared against Human and Frontier AI benchmark baselines.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Words per Sentence */}
        <div className="bg-white border border-[#C8D6EB] rounded-2xl p-4 shadow-xs space-y-2">
          <div className="flex justify-between items-center text-xs font-semibold text-[#52637D]">
            <span>Sentence Length</span>
            <span className="font-mono text-sm font-bold text-[#0B1E3B]">
              {wps !== undefined ? `${wps.toFixed(1)} w/s` : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#52637D] leading-relaxed">
            AI text tends to have higher sentence length uniformity (18–24 w/s). Human prose exhibits greater burstiness.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1 border-t border-[#EEF2F6]">
            <span>Human avg: ~15.2</span>
            <span>AI avg: ~21.8</span>
          </div>
        </div>

        {/* Metric 2: Automated Readability Index */}
        <div className="bg-white border border-[#C8D6EB] rounded-2xl p-4 shadow-xs space-y-2">
          <div className="flex justify-between items-center text-xs font-semibold text-[#52637D]">
            <span>Readability (ARI)</span>
            <span className="font-mono text-sm font-bold text-[#0B1E3B]">
              {ari !== undefined ? ari.toFixed(1) : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#52637D] leading-relaxed">
            Automated Readability Index grade level. Grade 12+ corresponds to collegiate vocabulary and complex syntax.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1 border-t border-[#EEF2F6]">
            <span>Target: College</span>
            <span>Grade {ari !== undefined ? Math.round(ari) : 12}</span>
          </div>
        </div>

        {/* Metric 3: Lexical Diversity (TTR) */}
        <div className="bg-white border border-[#C8D6EB] rounded-2xl p-4 shadow-xs space-y-2">
          <div className="flex justify-between items-center text-xs font-semibold text-[#52637D]">
            <span>Lexical Diversity</span>
            <span className="font-mono text-sm font-bold text-[#0B1E3B]">
              {ttr !== undefined ? `${ttr.toFixed(2)} TTR` : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#52637D] leading-relaxed">
            Type-Token Ratio measures vocabulary repetition. High TTR indicates diverse vocabulary; low TTR indicates repetitive phrasing.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1 border-t border-[#EEF2F6]">
            <span>Human: 0.65–0.85</span>
            <span>Repetitive: &lt;0.50</span>
          </div>
        </div>

        {/* Metric 4: Formal Suffixes */}
        <div className="bg-white border border-[#C8D6EB] rounded-2xl p-4 shadow-xs space-y-2">
          <div className="flex justify-between items-center text-xs font-semibold text-[#52637D]">
            <span>Formal Suffixes</span>
            <span className="font-mono text-sm font-bold text-[#0B1E3B]">
              {formalPct !== undefined ? `${formalPct.toFixed(1)}%` : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#52637D] leading-relaxed">
            Proportion of academic suffixes (-tion, -ment, -ized, -ance). Heavy concentration is a hallmark of corporate/LLM synthesis.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1 border-t border-[#EEF2F6]">
            <span>Human: ~4.2%</span>
            <span>AI: ~8.1%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
