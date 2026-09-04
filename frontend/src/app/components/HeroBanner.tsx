import React from "react";

export function HeroBanner() {
  return (
    <div className="mb-7">
      <div className="font-mono text-[10px] sm:text-[11px] font-medium tracking-[0.16em] uppercase text-[#0052CC] mb-2 flex items-center gap-2 select-none flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="text-[#0052CC] font-bold">+</span>
          Forensic Document Intelligence
        </span>
        <span className="w-1 h-1 rounded-full bg-[#CBD5E1]" />
        <span className="text-[#64748B]">SHA-256 Audit Trail</span>
        <span className="w-1 h-1 rounded-full bg-[#CBD5E1] hidden sm:inline" />
        <span className="font-mono text-[9.5px] text-[#94A3B8] hidden sm:inline tracking-widest">[SYS.VERIFY//V2.4]</span>
      </div>
      <h1 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#0F172A] tracking-[-0.035em] leading-[1.1]">
        AI Generated Text Detection
      </h1>
      <p className="text-[13px] sm:text-[14px] text-[#475569] font-normal leading-relaxed mt-2 max-w-2xl">
        <span className="font-semibold text-[#0F172A]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary classification, Human / AI with token-level attribution and forensic confidence calibration.
      </p>
    </div>
  );
}
