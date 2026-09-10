import React, { memo, useCallback } from "react";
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
  let bg = "rgba(16, 185, 129, 0.12)";
  let border = "rgba(16, 185, 129, 0.5)";

  if (seg.is_data) {
    bg = "rgba(148, 163, 184, 0.14)";
    border = "rgba(148, 163, 184, 0.4)";
  } else if (prob >= threshold) {
    bg = "rgba(244, 63, 94, 0.14)";
    border = "rgba(244, 63, 94, 0.6)";
  } else if (prob >= threshold * BORDERLINE_THRESHOLD_RATIO) {
    bg = "rgba(245, 158, 11, 0.14)";
    border = "rgba(245, 158, 11, 0.6)";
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
        isHovered ? "ring-2 ring-[#4F46E5] shadow-xs scale-[1.01]" : "hover:brightness-95"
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
    <div className="space-y-3">
      <div>
        <div className="font-display text-base font-bold text-slate-900">
          Highlighted Text Analysis
        </div>
        <p className="text-xs text-slate-500 mt-0.5">
          Sentences and paragraphs evaluated sequentially by the neural attention head.
        </p>
      </div>

      {/* Legend & Live Threshold Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs font-medium">
        <div className="flex flex-wrap items-center gap-3">
          {[
            { dot: "bg-emerald-500", label: `Human (< ${borderlineThreshold}%)` },
            { dot: "bg-amber-500", label: `Borderline (${borderlineThreshold}–${threshold}%)` },
            { dot: "bg-rose-500", label: `AI (≥ ${threshold}%)` },
            { dot: "bg-slate-400", label: "Data / Table" },
          ].map(({ dot, label }) => (
            <span key={label} className="flex items-center gap-1.5 text-slate-600 text-xs">
              <span className={`w-2 h-2 rounded-full ${dot}`} />
              <span>{label}</span>
            </span>
          ))}
        </div>
        <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
          Live Threshold: {threshold}%
        </span>
      </div>

      {/* Highlighted spans */}
      <div className="bg-slate-50/50 border border-slate-200/80 rounded-xl p-5 leading-relaxed text-[14px] text-slate-800 select-text max-h-[340px] overflow-y-auto">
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

      {/* Interactive Fragment Inspector Bar */}
      <div className="bg-white border border-slate-200/80 rounded-lg px-3.5 py-2 text-xs min-h-[38px] flex items-center justify-between shadow-2xs">
        {hoveredSegment ? (
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="font-mono text-[11px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
              Segment #{hoveredSegment.idx + 1}
            </span>
            {hoveredSegment.is_data ? (
              <span className="text-slate-600 font-medium">Data / Code Excluded</span>
            ) : hoveredSegment.prob >= threshold ? (
              <span className="font-medium text-rose-700">
                AI Score: {hoveredSegment.prob.toFixed(1)}% (Flagged &ge; {threshold}%)
              </span>
            ) : hoveredSegment.prob >= threshold * BORDERLINE_THRESHOLD_RATIO ? (
              <span className="font-medium text-amber-700">
                Borderline: {hoveredSegment.prob.toFixed(1)}%
              </span>
            ) : (
              <span className="font-medium text-emerald-700">
                Human-Written: {hoveredSegment.prob.toFixed(1)}% AI
              </span>
            )}
            <span className="text-slate-400 truncate max-w-[280px] italic hidden md:inline">
              &ldquo;{hoveredSegment.text}&rdquo;
            </span>
          </div>
        ) : (
          <span className="text-slate-400 text-xs">
            Hover over any highlighted sentence to inspect its exact score.
          </span>
        )}
      </div>
    </div>
  );
}
