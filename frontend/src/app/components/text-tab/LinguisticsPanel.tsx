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
        <div className="font-display text-lg font-bold text-[#0F172A]">
          Stylistic &amp; Linguistic Insights (Explainable AI)
        </div>
        <p className="text-xs text-[#64748B] mt-0.5">
          Empirical stylometric metrics compared against Human and Frontier AI benchmark baselines.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Metric 1: Words per Sentence */}
        <div className="bg-white border border-slate-200/80 border-t-2 border-t-[#2563EB] rounded-xl p-3.5 sm:p-4 space-y-2 shadow-2xs">
          <div className="flex justify-between items-center text-xs font-semibold text-[#475569]">
            <span>Sentence Length</span>
            <span className="font-mono text-sm font-bold text-[#0F172A]">
              {wps !== undefined ? `${wps.toFixed(1)} w/s` : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#475569] leading-relaxed">
            AI text tends to have higher sentence length uniformity (18–24 w/s). Human prose exhibits greater burstiness.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1.5 border-t border-slate-100">
            <span>Human avg: ~15.2</span>
            <span>AI avg: ~21.8</span>
          </div>
        </div>

        {/* Metric 2: Automated Readability Index */}
        <div className="bg-white border border-slate-200/80 border-t-2 border-t-[#2563EB] rounded-xl p-3.5 sm:p-4 space-y-2 shadow-2xs">
          <div className="flex justify-between items-center text-xs font-semibold text-[#475569]">
            <span>Readability (ARI)</span>
            <span className="font-mono text-sm font-bold text-[#0F172A]">
              {ari !== undefined ? ari.toFixed(1) : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#475569] leading-relaxed">
            Automated Readability Index grade level. Grade 12+ corresponds to collegiate vocabulary and complex syntax.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1.5 border-t border-slate-100">
            <span>Target: College</span>
            <span>Grade {ari !== undefined ? Math.round(ari) : 12}</span>
          </div>
        </div>

        {/* Metric 3: Lexical Diversity (TTR) */}
        <div className="bg-white border border-slate-200/80 border-t-2 border-t-[#2563EB] rounded-xl p-3.5 sm:p-4 space-y-2 shadow-2xs">
          <div className="flex justify-between items-center text-xs font-semibold text-[#475569]">
            <span>Lexical Diversity</span>
            <span className="font-mono text-sm font-bold text-[#0F172A]">
              {ttr !== undefined ? `${ttr.toFixed(2)} TTR` : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#475569] leading-relaxed">
            Type-Token Ratio measures vocabulary repetition. High TTR indicates diverse vocabulary; low TTR indicates repetitive phrasing.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1.5 border-t border-slate-100">
            <span>Human: 0.65–0.85</span>
            <span>Repetitive: &lt;0.50</span>
          </div>
        </div>

        {/* Metric 4: Formal Suffixes */}
        <div className="bg-white border border-slate-200/80 border-t-2 border-t-[#2563EB] rounded-xl p-3.5 sm:p-4 space-y-2 shadow-2xs">
          <div className="flex justify-between items-center text-xs font-semibold text-[#475569]">
            <span>Formal Suffixes</span>
            <span className="font-mono text-sm font-bold text-[#0F172A]">
              {formalPct !== undefined ? `${formalPct.toFixed(1)}%` : "—"}
            </span>
          </div>
          <p className="text-[11px] text-[#475569] leading-relaxed">
            Proportion of academic suffixes (-tion, -ment, -ized, -ance). Heavy concentration is a hallmark of corporate/LLM synthesis.
          </p>
          <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] pt-1.5 border-t border-slate-100">
            <span>Human: ~4.2%</span>
            <span>AI: ~8.1%</span>
          </div>
        </div>
      </div>

      {/* Feature Attribution Decision Drivers (XAI Breakdown) */}
      {linguistics.feature_attributions && linguistics.feature_attributions.length > 0 && (
        <div className="space-y-4">
          <div className="relative py-1 select-none">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-dashed border-slate-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 font-mono text-[9.5px] font-semibold tracking-[0.16em] uppercase text-[#64748B] flex items-center gap-1.5">
                <span className="text-[#2563EB] font-bold">+</span>
                FEATURE ATTRIBUTION MATRIX
                <span className="text-[#2563EB] font-bold">+</span>
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
                <span className="text-[#2563EB] font-mono text-xs font-bold">+</span>
                Forensic Feature Attribution (Decision Drivers)
              </div>
              <span className="text-[11px] text-[#64748B] font-mono">
                Statistical Evidence Breakdown
              </span>
            </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {linguistics.feature_attributions.map((attr, idx) => {
              const isAi = attr.direction === "ai";
              const isHuman = attr.direction === "human";
              const badgeClass = isAi
                ? "bg-rose-50 text-rose-800 border-rose-200"
                : isHuman
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-slate-50 text-slate-700 border-slate-200";
              const badgeLabel = isAi
                ? "AI Indicator"
                : isHuman
                ? "Human Indicator"
                : "Neutral Baseline";

              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col justify-between gap-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A]">{attr.feature}</span>
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${badgeClass}`}>
                      {badgeLabel} · {attr.value}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569] leading-relaxed">
                    {attr.impact}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    )}
    </div>
  );
}
