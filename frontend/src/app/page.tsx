"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useToast } from "./components/Toast";
import { useAnalysisHistory } from "./hooks/useAnalysisHistory";
import { useDetection } from "./hooks/useDetection";
import { useBatchDetection } from "./hooks/useBatchDetection";
import { SAMPLES } from "./constants/samples";
import { DetectionResult, HistoryEntry } from "./types";

import dynamic from "next/dynamic";
import { AppShell } from "./components/layout/AppShell";
import { type TabKey } from "./components/NavigationTabs";
import { TextWorkbenchTab } from "./components/text-tab/TextWorkbenchTab";
import { FileUploadTab } from "./components/file-tab/FileUploadTab";
import { ModelGuideTab } from "./components/guide-tab/ModelGuideTab";

const BenchmarkMetricsTab = dynamic(
  () => import("./components/metrics-tab/BenchmarkMetricsTab").then((mod) => mod.BenchmarkMetricsTab),
  {
    loading: () => (
      <div className="flex items-center justify-center p-16 text-slate-400 text-sm">
        Loading performance telemetry...
      </div>
    ),
    ssr: false,
  }
);

export default function Home() {
  const { addToast } = useToast();
  const { history, addEntry, clearHistory } = useAnalysisHistory();

  // Tab navigation & URL deep-linking
  const [activeTab, setActiveTab] = useState<TabKey>("text");

  // Modal / Drawer state needed for workbench interactions
  const [showShareModal, setShowShareModal] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [shareTargetResult, setShareTargetResult] = useState<DetectionResult | null>(null);

  // Core Detection Hook (Tab 1)
  const {
    text,
    setText,
    selectedModels,
    setSelectedModels,
    threshold,
    setThreshold,
    showAdvanced,
    setShowAdvanced,
    results,
    mode,
    linguistics,
    activeInspectorTab,
    setActiveInspectorTab,
    loading,
    hoveredSegment,
    setHoveredSegment,
    wordsCount,
    charsCount,
    readTime,
    tokensCount,
    numChunks,
    handleDetect,
    handleClear,
    restoreAnalysis,
    handleDownloadPDF,
  } = useDetection({
    onScanComplete: addEntry,
    onShowToast: addToast,
  });

  // Batch Detection Hook (Tab 2)
  const {
    loadedFiles,
    selectedFileIndices,
    setSelectedFileIndices,
    batchThreshold,
    setBatchThreshold,
    batchLoading,
    batchProgress,
    batchResults,
    handleFileUpload,
    handleRemoveFile,
    handleBatchDetect,
    handleClearBatch,
    exportBatchTXT,
    exportBatchCSV,
    handleDownloadPDF: handleBatchDownloadPDF,
  } = useBatchDetection({
    selectedModels,
    onShowToast: addToast,
  });

  // Deep-linking URL Sync
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab") as TabKey;
      if (tabParam && ["text", "file", "guide", "metrics"].includes(tabParam)) {
        setActiveTab(tabParam);
      }
    }
  }, []);

  const handleSelectTab = (tab: TabKey) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  };

  const recentHistory = useMemo(() => history.slice(0, 3), [history]);

  const handleSelectHistoryEntry = (entry: HistoryEntry) => {
    restoreAnalysis(entry);
    handleSelectTab("text");
    setShowHistoryDrawer(false);
  };

  const handleShare = (res: DetectionResult) => {
    setShareTargetResult(res);
    setShowShareModal(true);
  };

  const handleSetSample = (type: "ai" | "human" | "hybrid") => {
    setText(SAMPLES[type] || "");
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      history={history}
      clearHistory={clearHistory}
      onRestoreHistory={handleSelectHistoryEntry}
      shareTargetResult={shareTargetResult}
      showShareModal={showShareModal}
      setShowShareModal={setShowShareModal}
      showHistoryDrawer={showHistoryDrawer}
      setShowHistoryDrawer={setShowHistoryDrawer}
      onShowToast={addToast}
    >
      <div className={activeTab === "text" ? "block" : "hidden"}>
        <TextWorkbenchTab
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
          historyCount={history.length}
          onSetSample={handleSetSample}
          onOpenHistory={() => setShowHistoryDrawer(true)}
          onDetect={handleDetect}
          onClear={handleClear}
          addToast={addToast}
          results={results}
          mode={mode}
          linguistics={linguistics}
          activeInspectorTab={activeInspectorTab}
          setActiveInspectorTab={setActiveInspectorTab}
          hoveredSegment={hoveredSegment}
          setHoveredSegment={setHoveredSegment}
          recentHistory={recentHistory}
          onDownloadPDF={handleDownloadPDF}
          onShare={handleShare}
          onSelectHistoryEntry={handleSelectHistoryEntry}
        />
      </div>

      <div className={activeTab === "file" ? "block" : "hidden"}>
        <FileUploadTab
          loadedFiles={loadedFiles}
          selectedFileIndices={selectedFileIndices}
          setSelectedFileIndices={setSelectedFileIndices}
          selectedModels={selectedModels}
          setSelectedModels={setSelectedModels}
          batchThreshold={batchThreshold}
          setBatchThreshold={setBatchThreshold}
          batchLoading={batchLoading}
          batchProgress={batchProgress}
          batchResults={batchResults}
          onFileUpload={handleFileUpload}
          onRemoveFile={handleRemoveFile}
          onBatchDetect={handleBatchDetect}
          onClearBatch={handleClearBatch}
          onExportTXT={exportBatchTXT}
          onExportCSV={exportBatchCSV}
          onDownloadPDF={handleBatchDownloadPDF}
        />
      </div>

      {activeTab === "guide" && <ModelGuideTab />}
      {activeTab === "metrics" && <BenchmarkMetricsTab />}
    </AppShell>
  );
}
