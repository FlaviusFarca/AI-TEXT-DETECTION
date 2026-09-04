import React from "react";

export function HeroBanner() {
  return (
    <div className="mb-7">
      <h1 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#0F172A] tracking-[-0.035em] leading-[1.1]">
        AI Generated Text Detection
      </h1>
      <p className="text-[13px] sm:text-[14px] text-[#475569] font-normal leading-relaxed mt-2 max-w-2xl">
        <span className="font-semibold text-[#0F172A]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary classification, Human / AI with token-level attribution and forensic confidence calibration.
      </p>
    </div>
  );
}
