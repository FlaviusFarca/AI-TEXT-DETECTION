import React from "react";
import { Info } from "lucide-react";
import type { DetectionResult, TextSegment } from "../../types";

interface HighlightedTextProps {
  activeDisplayResult: DetectionResult | null;
  threshold: number;
  hoveredSegment: {
    text: string;
    prob: number;
    is_data: boolean;
    idx: number;
  } | null;
  setHoveredSegment: (seg: {
    text: string;
    prob: number;
    is_data: boolean;
    idx: number;
  } | null) => void;
}

export function HighlightedText({
  activeDisplayResult,
  threshold,
  hoveredSegment,
  setHoveredSegment,
}: HighlightedTextProps) {
  if (!activeDisplayResult || !activeDisplayResult.all_segments || activeDisplayResult.all_segments.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="font-display text-lg font-bold text-[#0F172A]">
          Highlighted Text Analysis
        </div>
        <p className="text-xs text-[#64748B] mt-0.5">
          Sentences and paragraphs evaluated sequentially by the neural attention head.
        </p>
      </div>

      {/* Legend & Live Threshold Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium">
        <div className="flex flex-wrap gap-3">
          {[
            { bg: "#bbf7d0", border: "#86efac", label: `Human (< ${Math.round(threshold * 0.6)}%)` },
            { bg: "#fde68a", border: "#fbbf24", label: `Borderline (${Math.round(threshold * 0.6)}–${threshold}%)` },
            { bg: "#fca5a5", border: "#f87171", label: `AI (≥ ${threshold}%)` },
            { bg: "#e5e7eb", border: "#d1d5db", label: "Data / Table (Skipped)" },
          ].map(({ bg, border, label }) => (
            <span key={label} className="flex items-center gap-1.5 text-[#334155]">
              <span className="w-3.5 h-3.5 rounded border" style={{ backgroundColor: bg, borderColor: border }} />
              {label}
            </span>
          ))}
        </div>
        <span className="text-[11px] font-mono font-semibold text-[#2563EB] bg-[#EFF6FF] px-2.5 py-1 rounded-md border border-[#BFDBFE]">
          Live Threshold: {threshold}%
        </span>
      </div>

      {/* Highlighted spans (Generous focal reading canvas) */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 leading-loose text-[15px] font-sans text-[#0F172A] select-text shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]">
        {activeDisplayResult.all_segments.map((seg: TextSegment, idx: number) => {
          const prob = seg.ai_prob;
          let bg = "#bbf7d0";
          let border = "#86efac";

          if (seg.is_data) {
            bg = "#e5e7eb"; border = "#d1d5db";
          } else if (prob >= threshold) {
            bg = "#fca5a5"; border = "#f87171";
          } else if (prob >= threshold * 0.6) {
            bg = "#fde68a"; border = "#fbbf24";
          }

          const isHovered = hoveredSegment?.idx === idx;

          return (
            <span
              key={idx}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (hoveredSegment?.idx === idx) {
                    setHoveredSegment(null);
                  } else {
                    setHoveredSegment({
                      text: seg.text,
                      prob: seg.ai_prob,
                      is_data: !!seg.is_data,
                      idx,
                    });
                  }
                }
              }}
              onClick={() => {
                if (hoveredSegment?.idx === idx) {
                  setHoveredSegment(null);
                } else {
                  setHoveredSegment({
                    text: seg.text,
                    prob: seg.ai_prob,
                    is_data: !!seg.is_data,
                    idx,
                  });
                }
              }}
              onMouseEnter={() =>
                setHoveredSegment({
                  text: seg.text,
                  prob: seg.ai_prob,
                  is_data: !!seg.is_data,
                  idx,
                })
              }
              onMouseLeave={() => setHoveredSegment(null)}
              style={{
                backgroundColor: bg,
                borderBottom: isHovered ? "2px solid #2563EB" : `2px solid ${border}`,
              }}
              className={`px-1.5 py-0.5 rounded-md mx-0.5 cursor-pointer transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
                isHovered
                  ? "ring-2 ring-[#2563EB] scale-[1.01]"
                  : "hover:brightness-95"
              }`}
            >
              {seg.text}{" "}
            </span>
          );
        })}
      </div>

      {/* Interactive Fragment Inspector Bar (Directional Left Accent Border, Zero Layout Shift) */}
      <div className="bg-[#F8FAFC] border-y border-r border-slate-200/80 border-l-4 border-l-[#2563EB] rounded-r-xl px-4 py-2.5 text-xs min-h-[44px] flex items-center justify-between">
        {hoveredSegment ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono font-bold text-[11px] bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] px-2 py-0.5 rounded">
              Segment #{hoveredSegment.idx + 1}
            </span>
            {hoveredSegment.is_data ? (
              <span className="font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded">
                Data / Code Excluded
              </span>
            ) : hoveredSegment.prob >= threshold ? (
              <span className="font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                AI Score: {hoveredSegment.prob.toFixed(1)}% (Flagged &ge; {threshold}%)
              </span>
            ) : hoveredSegment.prob >= threshold * 0.6 ? (
              <span className="font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                Borderline: {hoveredSegment.prob.toFixed(1)}%
              </span>
            ) : (
              <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Human-Written: {hoveredSegment.prob.toFixed(1)}% AI
              </span>
            )}
            <span className="text-[#475569] truncate max-w-[360px] italic hidden md:inline">
              &ldquo;{hoveredSegment.text}&rdquo;
            </span>
          </div>
        ) : (
          <div className="text-[11.5px] text-[#64748B] flex items-center gap-1.5">
            <Info size={13} className="text-[#2563EB]/70 shrink-0" />
            <span>Hover over any highlighted sentence to inspect its exact AI probability score and classification reason.</span>
          </div>
        )}
        <span className="text-[11px] text-[#64748B] font-mono shrink-0 ml-2 hidden sm:inline">
          Active Model: {activeDisplayResult.model_key ? activeDisplayResult.model_key.toUpperCase() : "V2"}
        </span>
      </div>
    </div>
  );
}
