import React from "react";

export function HeroBanner() {
  return (
    <div className="bg-white border border-[#D5E1F2] rounded-2xl p-5 mb-5 shadow-xs">
      {/* ── HEADER TITLE & DESCRIPTOR ── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1 pb-4 border-b border-[#E2E8F5]">
        <div>
          <h1 className="font-display text-xl md:text-2xl font-bold text-[#0B1E3B] tracking-tight leading-tight">
            AI Generated Text Detection
          </h1>
          <p className="text-xs md:text-sm text-[#475569] mt-0.5">
            <span className="font-semibold text-[#0B1E3B]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary classification, Human / AI
          </p>
        </div>
      </div>

      {/* ── COMPACT BENCHMARK TRUST ROW (4 METRICS) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3.5 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F5]">
        {/* Metric 1 */}
        <div className="flex items-center gap-2.5 sm:px-3 first:pl-0">
          <span className="font-display text-xl md:text-2xl font-extrabold text-[#0B1E3B] tracking-tight tabular-nums">
            96.1%
          </span>
          <span className="text-[11px] font-medium text-[#475569] leading-tight">
            accuracy on GPT-4 (RAID benchmark)
          </span>
        </div>

        {/* Metric 2 */}
        <div className="flex items-center gap-2.5 sm:px-3 pt-2 sm:pt-0">
          <span className="font-display text-xl md:text-2xl font-extrabold text-[#0B1E3B] tracking-tight tabular-nums">
            88.5%
          </span>
          <span className="text-[11px] font-medium text-[#475569] leading-tight">
            cross-model generalization (11 LLMs)
          </span>
        </div>

        {/* Metric 3 */}
        <div className="flex items-center gap-2.5 sm:px-3 pt-2 sm:pt-0">
          <span className="font-display text-xl md:text-2xl font-extrabold text-[#0B1E3B] tracking-tight tabular-nums">
            99.6%
          </span>
          <span className="text-[11px] font-medium text-[#475569] leading-tight">
            in-domain accuracy (HC3 dataset)
          </span>
        </div>

        {/* Metric 4 */}
        <div className="flex items-center gap-2.5 sm:px-3 pt-2 sm:pt-0 last:pr-0">
          <span className="font-display text-xl md:text-2xl font-extrabold text-[#0B1E3B] tracking-tight tabular-nums">
            3
          </span>
          <span className="text-[11px] font-medium text-[#475569] leading-tight">
            forensics engines (Neural &amp; Stylometric)
          </span>
        </div>
      </div>
    </div>
  );
}
