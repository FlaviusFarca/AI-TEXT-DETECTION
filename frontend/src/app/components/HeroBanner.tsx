import React from "react";

export function HeroBanner() {
  return (
    <>
      {/* ── HERO CARD ── */}
      <div className="hero-gradient-bg border border-[#C5D7F0] rounded-2xl p-7 md:p-8 mb-5 shadow-xs relative overflow-hidden">
        <div className="text-[11px] font-mono font-bold text-[#3B49DF] tracking-widest uppercase mb-2 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#3B49DF] animate-pulse" />
          Linguistic Forensics
        </div>
        <h1 className="font-display text-3xl md:text-[36px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
          AI Generated Text Detection
        </h1>
        <p className="text-sm font-medium text-[#52637D] mt-2">
          <span className="font-semibold text-[#0B1E3B]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary
          classification, Human / AI
        </p>
      </div>

      {/* ── TRUST STRIP / BENCHMARK BANNER (4 METRICS) ── */}
      <div className="bg-white border border-[#C8D6EB] rounded-2xl p-5 shadow-xs mb-6 text-sm">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-0 lg:divide-x divide-[#D5E1F2]">
          {/* Metric 1 */}
          <div className="flex items-center gap-3 lg:px-4 first:pl-1">
            <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
              96.1%
            </span>
            <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
              accuracy on GPT-4 (RAID benchmark)
            </span>
          </div>

          {/* Metric 2 */}
          <div className="flex items-center gap-3 lg:px-4">
            <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
              88.5%
            </span>
            <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
              cross-model generalization (11 LLMs)
            </span>
          </div>

          {/* Metric 3 */}
          <div className="flex items-center gap-3 lg:px-4">
            <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
              99.6%
            </span>
            <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
              in-domain accuracy (HC3 dataset)
            </span>
          </div>

          {/* Metric 4 */}
          <div className="flex items-center gap-3 lg:px-4 last:pr-1">
            <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
              3
            </span>
            <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
              forensics engines (Neural &amp; Stylometric)
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
