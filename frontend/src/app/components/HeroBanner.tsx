import React from "react";

export function HeroBanner() {
  return (
    <div className="mb-10">
      <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] font-normal text-[#0F172A] tracking-[-0.02em] leading-[1.1]">
        AI Generated Text Detection
      </h1>
      <p className="text-sm text-[#475569] font-normal leading-relaxed mt-3 max-w-2xl">
        <span className="font-semibold text-[#0F172A]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary classification, Human / AI with token-level attribution and forensic confidence calibration.
      </p>
    </div>
  );
}
