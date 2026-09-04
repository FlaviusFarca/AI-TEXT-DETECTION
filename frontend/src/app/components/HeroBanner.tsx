import React from "react";

export function HeroBanner() {
  return (
    <div className="mb-8">
      <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0A192F] tracking-[-0.03em] leading-[1.12]">
        AI Generated Text Detection
      </h1>
      <p className="text-[14px] sm:text-[15px] text-[#475569] font-normal leading-relaxed mt-2.5 max-w-2xl">
        <span className="font-semibold text-[#0A192F]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary classification, Human / AI with token-level attribution and forensic confidence calibration.
      </p>
    </div>
  );
}
