"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useToast } from "./components/Toast";
import { useAnalysisHistory } from "./hooks/useAnalysisHistory";
import { useDetection } from "./hooks/useDetection";
import { useBatchDetection } from "./hooks/useBatchDetection";
import { useLanguage } from "./context/LanguageContext";
import { SAMPLES } from "./constants/samples";
import { DetectionResult, HistoryEntry } from "./types";

// Modular Navigation & Content Tabs
import { NavigationTabs, type TabKey } from "./components/NavigationTabs";
import { TextWorkbenchTab } from "./components/text-tab/TextWorkbenchTab";
import { FileUploadTab } from "./components/file-tab/FileUploadTab";
import { ModelGuideTab } from "./components/guide-tab/ModelGuideTab";
import { BenchmarkMetricsTab } from "./components/metrics-tab/BenchmarkMetricsTab";
import { HistoryDrawer } from "./components/text-tab/HistoryDrawer";

// SaaS Platform Shell & Modals
import { SaaSTopNavbar } from "./components/saas/SaaSTopNavbar";
import { PricingModal } from "./components/saas/PricingModal";
import { ApiKeysModal } from "./components/saas/ApiKeysModal";
import { ShareReportModal } from "./components/saas/ShareReportModal";
import { AuthModal } from "./components/saas/AuthModal";

export default function Home() {
  const { addToast } = useToast();
  const { history, addEntry, clearHistory } = useAnalysisHistory();
  const { t } = useLanguage();

  // Tab navigation & URL deep-linking
  const [activeTab, setActiveTab] = useState<TabKey>("text");

  // Modals state
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showApiKeysModal, setShowApiKeysModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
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
    error,
    hoveredSegment,
    setHoveredSegment,
    wordsCount,
    charsCount,
    readTime,
    tokensCount,
    numChunks,
    handleDetect,
    handleClear,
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

  // Keyboard shortcut: Command/Ctrl + Enter
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (activeTab === "text" && !loading) {
          handleDetect();
        } else if (activeTab === "file" && !batchLoading) {
          handleBatchDetect();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, loading, batchLoading, handleDetect, handleBatchDetect]);

  const recentHistory = useMemo(() => history.slice(0, 3), [history]);

  const handleSelectHistoryEntry = (entry: HistoryEntry) => {
    setText(entry.fullText || entry.textSnippet);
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
    <div className="min-h-screen bg-[#F9FAFB] text-[#0F172A] font-sans pb-28 sm:pb-36 selection:bg-[#4F46E5] selection:text-white">
      {/* ── SAAS TOP APPLICATION HEADER ── */}
      <SaaSTopNavbar
        onOpenPricing={() => setShowPricingModal(true)}
        onOpenApiKeys={() => setShowApiKeysModal(true)}
        onOpenAuth={() => setShowAuthModal(true)}
      />

      <main className="max-w-6xl mx-auto pt-6 px-6">
        {/* ── NAVIGATION TABS ── */}
        <NavigationTabs activeTab={activeTab} onSelectTab={handleSelectTab} />

        {/* ── WORKSPACE TABS CONTENT ── */}
        {activeTab === "text" && (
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
        )}

        {activeTab === "file" && (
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
        )}

        {activeTab === "guide" && <ModelGuideTab />}
        {activeTab === "metrics" && <BenchmarkMetricsTab />}
      </main>

      {/* ── MODALS & DRAWERS ── */}
      <PricingModal
        isOpen={showPricingModal}
        onClose={() => setShowPricingModal(false)}
        onSelectPlan={(plan) => {
          addToast(`Plan updated to ${plan}.`, "success");
          setShowPricingModal(false);
        }}
      />

      <ApiKeysModal
        isOpen={showApiKeysModal}
        onClose={() => setShowApiKeysModal(false)}
      />

      <ShareReportModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        result={shareTargetResult}
      />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={(msg) => addToast(msg, "success")}
      />

      <HistoryDrawer
        showHistory={showHistoryDrawer}
        setShowHistory={setShowHistoryDrawer}
        history={history}
        clearHistory={clearHistory}
        onRestore={handleSelectHistoryEntry}
      />
    </div>
  );
}
