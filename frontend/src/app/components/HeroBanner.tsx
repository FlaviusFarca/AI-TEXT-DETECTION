import React from "react";

export function HeroBanner() {
  return (
    <>
      {/* ── HERO CARD ── */}
      <div className="hero-gradient-bg border border-[#C5D7F0] rounded-2xl py-4 px-6 mb-3 shadow-xs relative overflow-hidden flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div>
          <div className="text-[11px] font-mono font-bold text-[#3B49DF] tracking-widest uppercase flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#3B49DF] animate-pulse" />
            Linguistic Forensics
          </div>
          <h1 className="font-display text-2xl md:text-[28px] font-extrabold text-[#0B1E3B] tracking-tight leading-tight">
            AI Generated Text Detection
          </h1>
          <p className="text-xs md:text-sm font-medium text-[#475569] mt-0.5">
            <span className="font-semibold text-[#0B1E3B]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary classification, Human / AI
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 text-[11px] font-mono font-semibold text-[#3B49DF] bg-white/80 border border-[#C5D7F0] px-3 py-1.5 rounded-xl shadow-2xs">
          Empirical Evaluation Baseline
        </div>
      </div>

      {/* ── TRUST STRIP / BENCHMARK BANNER (4 METRICS) ── */}
      <div className="bg-white border border-[#C8D6EB] rounded-2xl py-2.5 px-5 mb-5 shadow-xs text-xs md:text-sm">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x divide-[#D5E1F2]">
          {/* Metric 1 */}
          <div className="flex items-center gap-3 lg:px-4 first:pl-1">
            <span className="font-display text-2xl md:text-[26px] font-extrabold text-[#0B1E3B] tracking-tight leading-none tabular-nums">
              96.1%
            </span>
            <span className="text-[11px] md:text-xs font-medium text-[#475569] max-w-[130px] leading-tight">
              accuracy on GPT-4 (RAID benchmark)
            </span>
          </div>

          {/* Metric 2 */}
          <div className="flex items-center gap-3 lg:px-4">
            <span className="font-display text-2xl md:text-[26px] font-extrabold text-[#0B1E3B] tracking-tight leading-none tabular-nums">
              88.5%
            </span>
            <span className="text-[11px] md:text-xs font-medium text-[#475569] max-w-[130px] leading-tight">
              cross-model generalization (11 LLMs)
            </span>
          </div>

          {/* Metric 3 */}
          <div className="flex items-center gap-3 lg:px-4">
            <span className="font-display text-2xl md:text-[26px] font-extrabold text-[#0B1E3B] tracking-tight leading-none tabular-nums">
              99.6%
            </span>
            <span className="text-[11px] md:text-xs font-medium text-[#475569] max-w-[130px] leading-tight">
              in-domain accuracy (HC3 dataset)
            </span>
          </div>

          {/* Metric 4 */}
          <div className="flex items-center gap-3 lg:px-4 last:pr-1">
            <span className="font-display text-2xl md:text-[26px] font-extrabold text-[#0B1E3B] tracking-tight leading-none tabular-nums">
              3
            </span>
            <span className="text-[11px] md:text-xs font-medium text-[#475569] max-w-[130px] leading-tight">
              forensics engines (Neural &amp; Stylometric)
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
