import React, { memo, useCallback, useState } from "react";
import { Copy, Check, PenLine, Maximize2, Minimize2 } from "lucide-react";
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
  onSwitchToEditor?: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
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
  let border = "rgba(16, 185, 129, 0.4)";

  if (seg.is_data) {
    bg = "rgba(148, 163, 184, 0.14)";
    border = "rgba(148, 163, 184, 0.35)";
  } else if (prob >= threshold) {
    bg = "rgba(244, 63, 94, 0.14)";
    border = "rgba(244, 63, 94, 0.55)";
  } else if (prob >= threshold * BORDERLINE_THRESHOLD_RATIO) {
    bg = "rgba(245, 158, 11, 0.14)";
    border = "rgba(245, 158, 11, 0.55)";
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
        isHovered
          ? "ring-2 ring-[#4F46E5] bg-indigo-50/90 shadow-xs scale-[1.01]"
          : "hover:brightness-95"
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
  onSwitchToEditor,
  isExpanded,
  onToggleExpand,
}: HighlightedTextProps) {
  const [copied, setCopied] = useState(false);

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

  const handleCopyText = useCallback(() => {
    if (!activeDisplayResult?.all_segments) return;
    const fullText = activeDisplayResult.all_segments.map((s) => s.text).join(" ");
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullText).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  }, [activeDisplayResult]);

  if (
    !activeDisplayResult ||
    !activeDisplayResult.all_segments ||
    activeDisplayResult.all_segments.length === 0
  ) {
    return null;
  }

  const borderlineThreshold = Math.round(threshold * BORDERLINE_THRESHOLD_RATIO);
  const totalSegments = activeDisplayResult.all_segments.length;
  const aiCount = activeDisplayResult.all_segments.filter(
    (s) => !s.is_data && s.ai_prob >= threshold
  ).length;
  const borderlineCount = activeDisplayResult.all_segments.filter(
    (s) => !s.is_data && s.ai_prob >= borderlineThreshold && s.ai_prob < threshold
  ).length;
  const humanCount = activeDisplayResult.all_segments.filter(
    (s) => !s.is_data && s.ai_prob < borderlineThreshold
  ).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 lg:p-7 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.03),0_6px_20px_rgba(0,0,0,0.03)] transition-all">
      {/* ── HEADER BAR ── */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 pb-3.5 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-nowrap">
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] tracking-tight whitespace-nowrap">
              Highlighted Text Analysis
            </h3>
            <span className="text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
              {totalSegments} {totalSegments === 1 ? "sentence" : "sentences"}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Sentences and paragraphs evaluated sequentially by the neural attention head.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
          <span className="text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-lg">
            Live Threshold: {threshold}%
          </span>
          <button
            type="button"
            onClick={handleCopyText}
            title="Copy document text"
            className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-200/90 hover:bg-slate-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          {onSwitchToEditor && (
            <button
              type="button"
              onClick={onSwitchToEditor}
              title="Edit text in editor"
              className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50/80 hover:bg-indigo-100/70 border border-indigo-200/80 px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-medium shadow-2xs"
            >
              <PenLine size={13} />
              <span>Edit Text</span>
            </button>
          )}
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              title={isExpanded ? "Collapse to standard width" : "Expand full width"}
              className="hidden lg:flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-200/90 hover:bg-slate-50 p-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs"
            >
              {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* ── LEGEND & BREAKDOWN STATS ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { dot: "bg-emerald-500", label: `Human (< ${borderlineThreshold}%)`, count: humanCount },
            { dot: "bg-amber-500", label: `Borderline (${borderlineThreshold}–${threshold}%)`, count: borderlineCount },
            { dot: "bg-rose-500", label: `AI (≥ ${threshold}%)`, count: aiCount },
            { dot: "bg-slate-400", label: "Data / Table", count: 0 },
          ].map(({ dot, label, count }) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 text-slate-600 text-[11.5px] bg-slate-50/90 border border-slate-200/70 px-2.5 py-0.5 rounded-md"
            >
              <span className={`w-2 h-2 rounded-full ${dot}`} />
              <span>{label}</span>
              {count > 0 && (
                <span className="font-mono text-[10.5px] text-slate-400 font-semibold">
                  ({count})
                </span>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* ── MAIN HIGHLIGHTED DOCUMENT CANVAS ── */}
      <div className="bg-[#FAFBFD] border border-slate-200/90 rounded-2xl p-5 sm:p-7 leading-relaxed text-[15px] sm:text-base text-slate-800 select-text min-h-[380px] max-h-[580px] overflow-y-auto shadow-inner">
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
    </div>
  );
}
