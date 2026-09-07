import React, { memo, useCallback } from "react";
import { Info } from "lucide-react";
import type { DetectionResult, TextSegment } from "../../types";
import { BORDERLINE_THRESHOLD_RATIO } from "../../constants/config";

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

interface SegmentSpanProps {
  seg: TextSegment;
  idx: number;
  threshold: number;
  isHovered: boolean;
  onSelect: (seg: TextSegment, idx: number) => void;
  onHover: (seg: TextSegment, idx: number) => void;
  onLeave: () => void;
}

const SegmentSpan = memo(function SegmentSpan({
  seg,
  idx,
  threshold,
  isHovered,
  onSelect,
  onHover,
  onLeave,
}: SegmentSpanProps) {
  const prob = seg.ai_prob;
  let bg = "#bbf7d0";
  let border = "#86efac";

  if (seg.is_data) {
    bg = "#e5e7eb";
    border = "#d1d5db";
  } else if (prob >= threshold) {
    bg = "#fca5a5";
    border = "#f87171";
  } else if (prob >= threshold * BORDERLINE_THRESHOLD_RATIO) {
    bg = "#fde68a";
    border = "#fbbf24";
  }

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={isHovered}
      aria-label={`Fragment ${idx + 1}: ${seg.ai_prob.toFixed(1)}% AI probability`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(seg, idx);
        }
      }}
      onClick={() => onSelect(seg, idx)}
      onMouseEnter={() => onHover(seg, idx)}
      onMouseLeave={onLeave}
      style={{
        backgroundColor: bg,
        borderBottom: isHovered ? "2px solid #4F46E5" : `2px solid ${border}`,
      }}
      className={`px-1.5 py-0.5 rounded-md mx-0.5 cursor-pointer transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
        isHovered ? "ring-2 ring-[#4F46E5] scale-[1.01]" : "hover:brightness-95"
      }`}
    >
      {seg.text}{" "}
    </span>
  );
});

export function HighlightedText({
  activeDisplayResult,
  threshold,
  hoveredSegment,
  setHoveredSegment,
}: HighlightedTextProps) {
  const handleSelect = useCallback(
    (seg: TextSegment, idx: number) => {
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
    },
    [hoveredSegment, setHoveredSegment]
  );

  const handleHover = useCallback(
    (seg: TextSegment, idx: number) => {
      setHoveredSegment({
        text: seg.text,
        prob: seg.ai_prob,
        is_data: !!seg.is_data,
        idx,
      });
    },
    [setHoveredSegment]
  );

  const handleLeave = useCallback(() => {
    setHoveredSegment(null);
  }, [setHoveredSegment]);

  if (!activeDisplayResult || !activeDisplayResult.all_segments || activeDisplayResult.all_segments.length === 0) {
    return null;
  }

  const borderlineThreshold = Math.round(threshold * BORDERLINE_THRESHOLD_RATIO);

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
        <div className="flex flex-wrap gap-2.5">
          {[
            { bg: "#bbf7d0", border: "#86efac", label: `Human (< ${borderlineThreshold}%)` },
            { bg: "#fde68a", border: "#fbbf24", label: `Borderline (${borderlineThreshold}–${threshold}%)` },
            { bg: "#fca5a5", border: "#f87171", label: `AI (≥ ${threshold}%)` },
            { bg: "#e5e7eb", border: "#d1d5db", label: "Data / Table" },
          ].map(({ bg, border, label }) => (
            <span key={label} className="flex items-center gap-1.5 text-slate-600">
              <span className="w-3 h-3 rounded border" style={{ backgroundColor: bg, borderColor: border }} />
              {label}
            </span>
          ))}
        </div>
        <span className="text-[10.5px] font-mono font-semibold text-[#4F46E5] bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
          Live Threshold: {threshold}%
        </span>
      </div>

      {/* Highlighted spans (Focal reading canvas with clean scroll) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 leading-loose text-[14.5px] font-sans text-[#0F172A] select-text shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)] max-h-[360px] overflow-y-auto">
        {activeDisplayResult.all_segments.map((seg: TextSegment, idx: number) => (
          <SegmentSpan
            key={idx}
            seg={seg}
            idx={idx}
            threshold={threshold}
            isHovered={hoveredSegment?.idx === idx}
            onSelect={handleSelect}
            onHover={handleHover}
            onLeave={handleLeave}
          />
        ))}
      </div>

      {/* Interactive Fragment Inspector Bar (Directional Left Accent Border) */}
      <div className="bg-[#F8FAFC] border-y border-r border-slate-200/80 border-l-4 border-l-[#4F46E5] rounded-r-xl px-3.5 py-2 text-xs min-h-[40px] flex items-center justify-between">
        {hoveredSegment ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-bold text-[10.5px] bg-indigo-50 text-[#4F46E5] border border-indigo-100 px-2 py-0.5 rounded">
              Segment #{hoveredSegment.idx + 1}
            </span>
            {hoveredSegment.is_data ? (
              <span className="font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded">
                Data / Code Excluded
              </span>
            ) : hoveredSegment.prob >= threshold ? (
              <span className="font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                AI Score: {hoveredSegment.prob.toFixed(1)}% (Flagged &ge; {threshold}%)
              </span>
            ) : hoveredSegment.prob >= threshold * BORDERLINE_THRESHOLD_RATIO ? (
              <span className="font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                Borderline: {hoveredSegment.prob.toFixed(1)}%
              </span>
            ) : (
              <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Human-Written: {hoveredSegment.prob.toFixed(1)}% AI
              </span>
            )}
            <span className="text-slate-500 truncate max-w-[280px] italic hidden md:inline">
              &ldquo;{hoveredSegment.text}&rdquo;
            </span>
          </div>
        ) : (
          <div className="text-[11.5px] text-slate-500 flex items-center gap-1.5">
            <Info size={13} className="text-[#4F46E5] shrink-0" />
            <span>Hover over any highlighted sentence to inspect its exact score.</span>
          </div>
        )}
      </div>
    </div>
  );
}
