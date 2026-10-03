"use client";

import React, { useState, useEffect } from "react";
import { PenLine, FileSearch, Maximize2, Minimize2 } from "lucide-react";
import { TextEditorPanel } from "./TextEditorPanel";
import { WorkbenchInspector } from "./WorkbenchInspector";
import { HighlightedText } from "./HighlightedText";
import { DetectionResult, LinguisticsData, HistoryEntry, InspectorTab } from "../../types";

export interface TextWorkbenchTabProps {
  text: string;
  setText: (t: string) => void;
  loading: boolean;
  selectedModels: string[];
  setSelectedModels: (m: string[]) => void;
  threshold: number;
  setThreshold: (th: number) => void;
  showAdvanced: boolean;
  setShowAdvanced: (s: boolean) => void;
  wordsCount: number;
  charsCount: number;
  readTime: number;
  tokensCount: number;
  historyCount: number;
  onOpenHistory: () => void;
  onDetect: () => void;
  onClear: () => void;
  addToast: (msg: string, type: "success" | "error" | "info") => void;

  results: DetectionResult[];
  mode: "single" | "compare";
  linguistics?: LinguisticsData;
  activeInspectorTab: InspectorTab;
  setActiveInspectorTab: (tab: InspectorTab) => void;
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
  recentHistory: HistoryEntry[];
  onDownloadPDF: (res?: DetectionResult) => void;
  onShare: (res: DetectionResult) => void;
  onSelectHistoryEntry: (entry: HistoryEntry) => void;
}

export function TextWorkbenchTab({
  text,
  setText,
  loading,
  selectedModels,
  setSelectedModels,
  threshold,
  setThreshold,
  showAdvanced,
  setShowAdvanced,
  wordsCount,
  charsCount,
  readTime,
  tokensCount,
  historyCount,
  onOpenHistory,
  onDetect,
  onClear,
  addToast,
  results,
  mode,
  linguistics,
  activeInspectorTab,
  setActiveInspectorTab,
  hoveredSegment,
  setHoveredSegment,
  recentHistory,
  onDownloadPDF,
  onShare,
  onSelectHistoryEntry,
}: TextWorkbenchTabProps) {
  const hasDetected = results.length > 0;
  const topResult = results[0] || null;

  const [activeCanvasView, setActiveCanvasView] = useState<"analysis" | "editor">("analysis");
  const [isExpanded, setIsExpanded] = useState(false);

  // Automatically show analysis view when new results arrive
  useEffect(() => {
    if (hasDetected) {
      setActiveCanvasView("analysis");
    }
  }, [hasDetected, results]);

  return (
    <div
      role="tabpanel"
      id="panel-text"
      aria-labelledby="tab-text"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start"
    >
      {/* Primary Workspace Column (7 cols standard, 12 cols when expanded) */}
      <div
        className={`${
          isExpanded ? "lg:col-span-12" : "lg:col-span-7"
        } flex flex-col space-y-3.5 transition-all duration-200`}
      >
        {/* View mode switcher when evaluation results are available */}
        {hasDetected && (
          <div className="flex items-center justify-between gap-3 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveCanvasView("analysis")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeCanvasView === "analysis"
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileSearch
                  size={13}
                  className={activeCanvasView === "analysis" ? "text-[#4F46E5]" : "text-slate-400"}
                />
                <span>Highlighted Analysis</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCanvasView("editor")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeCanvasView === "editor"
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <PenLine
                  size={13}
                  className={activeCanvasView === "editor" ? "text-[#4F46E5]" : "text-slate-400"}
                />
                <span>Edit Source Text</span>
              </button>
            </div>

            <div className="flex items-center gap-2 pr-1">
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? "Collapse to side-by-side view" : "Expand document canvas full width"}
                className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer shadow-2xs"
              >
                {isExpanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                <span>{isExpanded ? "Side-by-side" : "Expand Canvas"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Render either Highlighted Analysis Canvas or Source Text Editor */}
        {hasDetected && activeCanvasView === "analysis" ? (
          <HighlightedText
            activeDisplayResult={topResult}
            threshold={threshold}
            hoveredSegment={hoveredSegment}
            setHoveredSegment={setHoveredSegment}
            onSwitchToEditor={() => setActiveCanvasView("editor")}
            isExpanded={isExpanded}
            onToggleExpand={() => setIsExpanded(!isExpanded)}
          />
        ) : (
          <TextEditorPanel
            text={text}
            setText={setText}
            loading={loading}
            selectedModels={selectedModels}
            setSelectedModels={setSelectedModels}
            threshold={threshold}
            setThreshold={setThreshold}
            showAdvanced={showAdvanced}
            setShowAdvanced={setShowAdvanced}
            wordsCount={wordsCount}
            charsCount={charsCount}
            readTime={readTime}
            tokensCount={tokensCount}
            historyCount={historyCount}
            onOpenHistory={onOpenHistory}
            onDetect={onDetect}
            onClear={onClear}
            addToast={addToast}
          />
        )}
      </div>

      {/* Docked Inspector Companion Column (5 cols standard, 12 cols when expanded) */}
      <div
        className={`${
          isExpanded ? "lg:col-span-12" : "lg:col-span-5"
        } flex flex-col space-y-4 transition-all duration-200`}
      >
        <WorkbenchInspector
          hasDetected={hasDetected}
          topResult={topResult}
          results={results}
          mode={mode}
          threshold={threshold}
          linguistics={linguistics}
          activeInspectorTab={activeInspectorTab}
          setActiveInspectorTab={setActiveInspectorTab}
          hoveredSegment={hoveredSegment}
          setHoveredSegment={setHoveredSegment}
          recentHistory={recentHistory}
          historyCount={historyCount}
          onOpenHistory={onOpenHistory}
          onDownloadPDF={onDownloadPDF}
          onShare={onShare}
          onSelectHistoryEntry={onSelectHistoryEntry}
        />
      </div>
    </div>
  );
}

