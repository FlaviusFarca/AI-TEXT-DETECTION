import React from "react";

export function HeroBanner() {
  return (
    <div className="mb-6">
      <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0B1E3B] tracking-tight leading-tight">
        AI Generated Text Detection
      </h1>
      <p className="text-xs md:text-sm text-[#475569] mt-1">
        <span className="font-semibold text-[#0B1E3B]">Neural (RoBERTa) &amp; Stylometric Forensics</span> · Binary classification, Human / AI
      </p>
    </div>
  );
}
