"use client";

import React from "react";
import { TextEditorPanel } from "./TextEditorPanel";
import { WorkbenchInspector } from "./WorkbenchInspector";
import { DetectionResult, LinguisticsData, HistoryEntry } from "../../types";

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
  numChunks: number;
  historyCount: number;
  onSetSample: (type: "ai" | "human" | "hybrid") => void;
  onOpenHistory: () => void;
  onDetect: () => void;
  onClear: () => void;
  addToast: (msg: string, type: "success" | "error" | "info") => void;

  results: DetectionResult[];
  mode: "single" | "compare";
  linguistics?: LinguisticsData;
  activeInspectorTab: "overview" | "sentences" | "linguistics" | "progression";
  setActiveInspectorTab: (tab: "overview" | "sentences" | "linguistics" | "progression") => void;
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
  numChunks,
  historyCount,
  onSetSample,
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

  return (
    <div
      role="tabpanel"
      id="panel-text"
      aria-labelledby="tab-text"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start"
    >
      {/* Left Column: Editor Canvas (7 cols) */}
      <div className="lg:col-span-7 flex flex-col space-y-4">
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
          numChunks={numChunks}
          historyCount={historyCount}
          onSetSample={onSetSample}
          onOpenHistory={onOpenHistory}
          onDetect={onDetect}
          onClear={onClear}
          addToast={addToast}
        />
      </div>

      {/* Right Column: Docked Inspector Workbench (5 cols) */}
      <div className="lg:col-span-5 flex flex-col space-y-4">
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

