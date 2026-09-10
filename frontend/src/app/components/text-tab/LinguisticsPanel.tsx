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

  // Visual calculation for stylometric progress bars
  const wpsVal = wps ?? 15.2;
  const wpsProgress = Math.min(100, Math.max(0, ((wpsVal - 10) / 20) * 100));

  const ariVal = ari ?? 12.0;
  const ariProgress = Math.min(100, Math.max(0, ((ariVal - 4) / 16) * 100));

  const ttrVal = ttr ?? 0.65;
  const ttrProgress = Math.min(100, Math.max(0, ttrVal * 100));

  const formalVal = formalPct ?? 5.0;
  const formalProgress = Math.min(100, Math.max(0, (formalVal / 15) * 100));

  return (
    <div className="space-y-4">
      <div>
        <div className="font-display text-base font-bold text-slate-900">
          Stylistic &amp; Linguistic Insights
        </div>
        <p className="text-xs text-slate-500 mt-0.5">
          Stylometric measurements compared against human and LLM baselines.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Metric 1: Sentence Length */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 space-y-2 shadow-2xs">
          <div className="flex justify-between items-baseline">
            <span className="text-xs font-medium text-slate-600">Sentence Length</span>
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {wps !== undefined ? `${wps.toFixed(1)} w/s` : "—"}
            </span>
          </div>
          {/* Visual Benchmark Bar */}
          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4F46E5] rounded-full transition-all duration-500"
                style={{ width: `${wpsProgress}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Human: ~15.2</span>
              <span>AI: ~21.8</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Uniform sentence lengths often correlate with generated text.
          </p>
        </div>

        {/* Metric 2: Readability */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 space-y-2 shadow-2xs">
          <div className="flex justify-between items-baseline">
            <span className="text-xs font-medium text-slate-600">Readability (ARI)</span>
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {ari !== undefined ? ari.toFixed(1) : "—"}
            </span>
          </div>
          {/* Visual Benchmark Bar */}
          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${ariProgress}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>College: 12+</span>
              <span>Grade {ari !== undefined ? Math.round(ari) : 12}</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Automated Readability Index grade level estimate.
          </p>
        </div>

        {/* Metric 3: Lexical Diversity */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 space-y-2 shadow-2xs">
          <div className="flex justify-between items-baseline">
            <span className="text-xs font-medium text-slate-600">Lexical Diversity</span>
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {ttr !== undefined ? `${ttr.toFixed(2)} TTR` : "—"}
            </span>
          </div>
          {/* Visual Benchmark Bar */}
          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  ttrVal >= 0.65 ? "bg-emerald-500" : "bg-amber-500"
                }`}
                style={{ width: `${ttrProgress}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Human: 0.65–0.85</span>
              <span>Low: &lt;0.50</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Type-Token Ratio of unique vs total words.
          </p>
        </div>

        {/* Metric 4: Formal Suffixes */}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 space-y-2 shadow-2xs">
          <div className="flex justify-between items-baseline">
            <span className="text-xs font-medium text-slate-600">Formal Suffixes</span>
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {formalPct !== undefined ? `${formalPct.toFixed(1)}%` : "—"}
            </span>
          </div>
          {/* Visual Benchmark Bar */}
          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4F46E5] rounded-full transition-all duration-500"
                style={{ width: `${formalProgress}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Human: ~4.2%</span>
              <span>AI: ~8.1%</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Percentage of formal derivational endings.
          </p>
        </div>
      </div>

      {/* Feature Attribution */}
      {linguistics.feature_attributions && linguistics.feature_attributions.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
            Forensic Feature Attribution
          </div>
          <div className="space-y-1.5">
            {linguistics.feature_attributions.map((attr, idx) => {
              const isAi = attr.direction === "ai";
              const isHuman = attr.direction === "human";
              const badgeClass = isAi
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : isHuman
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-100 text-slate-600 border-slate-200";
              const badgeLabel = isAi
                ? "AI Indicator"
                : isHuman
                ? "Human Indicator"
                : "Neutral";

              return (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-slate-200/80 bg-white flex flex-col gap-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">{attr.feature}</span>
                    <span className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded border ${badgeClass}`}>
                      {badgeLabel} · {attr.value}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {attr.impact}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
