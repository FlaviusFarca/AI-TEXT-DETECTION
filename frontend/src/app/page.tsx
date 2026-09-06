"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import axios from "axios";
import { AlertCircle, FileCheck, Clock, ShieldCheck } from "lucide-react";
import type {
  DetectionResponse,
  DetectionResult,
  BatchResult,
  LoadedFile,
  HistoryEntry,
} from "./types";
import { useToast } from "./components/Toast";
import { useAnalysisHistory } from "./hooks/useAnalysisHistory";
import { SAMPLES } from "./constants/samples";

// Modular Components
import { NavigationTabs, type TabKey } from "./components/NavigationTabs";
import { TextEditorPanel } from "./components/text-tab/TextEditorPanel";
import { SingleResultCard } from "./components/text-tab/SingleResultCard";
import { CompareCard } from "./components/text-tab/CompareCard";
import { HighlightedText } from "./components/text-tab/HighlightedText";
import { LinguisticsPanel } from "./components/text-tab/LinguisticsPanel";
import { EvolutionChart } from "./components/text-tab/EvolutionChart";
import { HistoryDrawer } from "./components/text-tab/HistoryDrawer";
import { FileUploadTab } from "./components/file-tab/FileUploadTab";
import { ModelGuideTab } from "./components/guide-tab/ModelGuideTab";
import { BenchmarkMetricsTab } from "./components/metrics-tab/BenchmarkMetricsTab";

// SaaS Platform Shell & Modals
import { SaaSTopNavbar } from "./components/saas/SaaSTopNavbar";
import { PricingModal } from "./components/saas/PricingModal";
import { ApiKeysModal } from "./components/saas/ApiKeysModal";
import { ShareReportModal } from "./components/saas/ShareReportModal";

import {
  PERCENT_TO_RATIO,
  DEFAULT_API_BASE,
  DEFAULT_API_TIMEOUT,
  MAX_FILE_SIZE_BYTES,
  RATE_LIMIT_PER_MINUTE,
} from "./constants/config";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_BASE;

function sanitizeInputText(raw: string): string {
  // Strip null bytes and non-printable control characters while preserving newlines and tabs
  return raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
}

export default function Home() {
  const { addToast } = useToast();
  const { history, addEntry, clearHistory } = useAnalysisHistory();

  // Tab navigation
  const [activeTab, setActiveTab] = useState<TabKey>("text");

  // SaaS Account & Metering State
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showApiKeysModal, setShowApiKeysModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareTargetResult, setShareTargetResult] = useState<DetectionResult | null>(null);
  const [wordsUsed, setWordsUsed] = useState(2160);
  const [wordsLimit, setWordsLimit] = useState(5000);
  const [currentPlan, setCurrentPlan] = useState("Free Starter");

  // Tab 1 — Text analysis state
  const [text, setText] = useState("");
  const [selectedModels, setSelectedModels] = useState<string[]>(["v2"]);
  const [threshold, setThreshold] = useState(50);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resultData, setResultData] = useState<DetectionResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compareActiveModel, setCompareActiveModel] = useState<string>("v2");
  const [inspectorTab, setInspectorTab] = useState<"overview" | "sentences" | "linguistics" | "progression">("overview");
  const [showHistory, setShowHistory] = useState(false);
  const [hoveredSegment, setHoveredSegment] = useState<{
    text: string;
    prob: number;
    is_data: boolean;
    idx: number;
  } | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Tab 2 — Batch file analysis state
  const [loadedFiles, setLoadedFiles] = useState<LoadedFile[]>([]);
  const [selectedFileIndices, setSelectedFileIndices] = useState<number[]>([]);
  const [batchThreshold, setBatchThreshold] = useState(50);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchResults, setBatchResults] = useState<BatchResult[]>([]);

  // ── Derived metrics (memoized for instantaneous keystroke responsiveness) ──
  const { wordsCount, charsCount, readTime, tokensCount, numChunks } = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const read = Math.max(1, Math.ceil(words / 200));
    const tokens = Math.ceil(words * 1.3);
    const chunks = Math.max(1, Math.ceil(tokens / 126));
    return { wordsCount: words, charsCount: chars, readTime: read, tokensCount: tokens, numChunks: chunks };
  }, [text]);

  const activeDisplayResult = resultData
    ? (resultData.results.find((r) => r.model_key === compareActiveModel) || resultData.results[0])
    : null;

  // Fetch SaaS account usage on mount & handle deep-linking
  useEffect(() => {
    axios
      .get(`${API_BASE}/api/saas/usage`)
      .then((res) => {
        if (res.data) {
          if (res.data.words_used !== undefined) setWordsUsed(res.data.words_used);
          if (res.data.words_limit !== undefined) setWordsLimit(res.data.words_limit);
          if (res.data.plan) setCurrentPlan(res.data.plan);
        }
      })
      .catch(() => {});

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("modal") === "pricing") setShowPricingModal(true);
      if (params.get("modal") === "share") {
        setShareTargetResult({
          model: "RoBERTa v2",
          model_key: "v2",
          ai_percentage: 98.4,
          prob_ai: 98.4,
          prob_human: 1.6,
          label: "AI-Generated",
          threshold_pct: 50,
          num_chunks: 4,
          high_ai_segments: [],
          all_segments: [],
          sha256_hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        });
        setShowShareModal(true);
      }
      if (params.get("drawer") === "history") setShowHistory(true);
      const tabParam = params.get("tab");
      if (tabParam === "guide" || tabParam === "metrics" || tabParam === "file") {
        setActiveTab(tabParam as TabKey);
      }
      const sampleParam = params.get("sample");
      if (sampleParam && (sampleParam === "ai" || sampleParam === "human" || sampleParam === "hybrid")) {
        setText(SAMPLES[sampleParam]);
      }
      if (params.get("models") === "compare") {
        setSelectedModels(["v2", "rf"]);
      }
    }
  }, []);

  // ── Handlers ─────────────────────────────────────────────────────────────
  const setSample = (type: "ai" | "human" | "hybrid") => {
    setText(SAMPLES[type]);
    setResultData(null);
    setErrorMsg(null);
  };

  const activeDetectReqId = useRef(0);

  const extractErrorMessage = (err: any, fallback: string): string => {
    if (err?.code === "ECONNABORTED" || err?.message?.toLowerCase().includes("timeout")) {
      return "Request timed out after 60 seconds. The deep neural model is processing a heavy load. Please try again or with a shorter snippet.";
    }
    if (err?.response?.status === 429) {
      return `Rate limit exceeded (${RATE_LIMIT_PER_MINUTE} req/min). Please wait a few moments before sending another analysis.`;
    }
    if (err?.response?.status === 413) {
      return "Document payload too large. Maximum supported document size is 25 MB.";
    }
    if (err?.code === "ERR_NETWORK" || (!err?.response && err?.message === "Network Error")) {
      return "Cannot connect to the TextScan forensic API. Please ensure the backend server is running on port 8000.";
    }
    const detail = err?.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((d: any) => (typeof d === "string" ? d : d.msg || JSON.stringify(d)))
        .join("; ");
    }
    if (err?.message && typeof err.message === "string" && !err.response) {
      return err.message;
    }
    return fallback;
  };

  const handleSelectTab = (tab: TabKey) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "text") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", tab);
      }
      window.history.replaceState({}, "", url.toString());
    }
  };

  const recentHistory = useMemo(() => history.slice(0, 3), [history]);

  const handleDetect = async () => {
    const reqId = ++activeDetectReqId.current;
    const cleanText = sanitizeInputText(text);
    if (!cleanText.trim() || selectedModels.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await axios.post(
        `${API_BASE}/api/detect`,
        {
          text: cleanText,
          models: selectedModels,
          threshold: threshold / PERCENT_TO_RATIO,
        },
        { timeout: DEFAULT_API_TIMEOUT }
      );
      if (reqId !== activeDetectReqId.current) return;
      setResultData(res.data);
      if (res.data.results && res.data.results.length > 0) {
        setCompareActiveModel(res.data.results[0].model_key || "v2");
      }
      addEntry(cleanText, res.data);
      setWordsUsed((prev) => prev + wordsCount);
      addToast(
        selectedModels.length > 1
          ? `Comparative analysis complete (${selectedModels.length} models).`
          : "Analysis complete.",
        "success"
      );
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    } catch (err: any) {
      if (reqId !== activeDetectReqId.current) return;
      console.error(err);
      const msg = extractErrorMessage(
        err,
        "Analysis failed. Make sure the backend server is running on port 8000."
      );
      setErrorMsg(msg);
      addToast(msg, "error");
    } finally {
      if (reqId === activeDetectReqId.current) {
        setLoading(false);
      }
    }
  };

  const handleClear = () => {
    activeDetectReqId.current++;
    setText("");
    setResultData(null);
    setErrorMsg(null);
  };

  const handleDownloadPDF = async (resItem: DetectionResult | BatchResult, filename = "Analysis") => {
    let url: string | null = null;
    try {
      const response = await axios.post(
        `${API_BASE}/api/generate-pdf`,
        { result: resItem, filename },
        { responseType: "blob", timeout: DEFAULT_API_TIMEOUT }
      );
      url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `TextScan_Report_${filename}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      addToast("PDF report downloaded.", "success");
    } catch (e: any) {
      console.error(e);
      const msg = extractErrorMessage(e, "Could not generate PDF report. Check backend.");
      addToast(msg, "error");
    } finally {
      if (url) {
        window.URL.revokeObjectURL(url);
      }
    }
  };

  // ── File upload handlers ─────────────────────────────────────────────────
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const formData = new FormData();
    let hasOversized = false;
    for (let i = 0; i < files.length; i++) {
      if (files[i].size > MAX_FILE_SIZE_BYTES) {
        hasOversized = true;
        continue;
      }
      formData.append("files", files[i]);
    }
    if (hasOversized) {
      addToast("Some files exceeded the 25 MB limit and were skipped.", "error");
    }
    try {
      const res = await axios.post(`${API_BASE}/api/parse-files`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: DEFAULT_API_TIMEOUT,
      });
      const newFiles: LoadedFile[] = res.data.files || [];
      const updated = [...loadedFiles, ...newFiles];
      setLoadedFiles(updated);
      // Auto-select only valid files with text content
      const validIndices = updated
        .map((f, i) => (f.text && f.text.trim().length > 0 && !f.error ? i : -1))
        .filter((i) => i >= 0);
      setSelectedFileIndices(validIndices);
      addToast(`${newFiles.length} file(s) loaded successfully.`, "success");
    } catch (e: any) {
      console.error(e);
      const msg = extractErrorMessage(e, "Failed to parse uploaded files. Check file format.");
      addToast(msg, "error");
    }
  };

  const handleRemoveFile = (idx: number) => {
    const updated = loadedFiles.filter((_, i) => i !== idx);
    setLoadedFiles(updated);
    const validIndices = updated
      .map((f, i) => (f.text && f.text.trim().length > 0 && !f.error ? i : -1))
      .filter((i) => i >= 0);
    setSelectedFileIndices(validIndices);
  };

  const handleBatchDetect = async () => {
    const toRun = selectedFileIndices.map((i) => loadedFiles[i]).filter(Boolean);
    if (toRun.length === 0 || selectedModels.length === 0) return;
    setBatchLoading(true);
    setBatchProgress(20);
    try {
      const items = toRun.map((f) => ({ filename: f.filename, text: sanitizeInputText(f.text) }));
      setBatchProgress(50);
      const res = await axios.post(
        `${API_BASE}/api/batch-detect`,
        {
          items,
          models: selectedModels,
          threshold: batchThreshold / PERCENT_TO_RATIO,
        },
        { timeout: DEFAULT_API_TIMEOUT }
      );
      const results: BatchResult[] = res.data.results || [];
      setBatchProgress(90);
      setBatchResults(results);
      addToast(`Batch analysis complete: ${results.length} results generated.`, "success");
    } catch (e: any) {
      console.error(e);
      const msg = extractErrorMessage(e, "Batch analysis encountered an error.");
      addToast(msg, "error");
    } finally {
      setBatchLoading(false);
      setBatchProgress(100);
    }
  };

  const handleClearBatch = () => {
    setLoadedFiles([]);
    setSelectedFileIndices([]);
    setBatchResults([]);
    setBatchProgress(0);
  };

  const exportBatchTXT = () => {
    if (batchResults.length === 0) return;
    let url: string | null = null;
    try {
      let txt = `TextScan Batch Analysis Report\nGenerated: ${new Date().toLocaleString()}\nThreshold: ${batchThreshold}%\n\n`;
      batchResults.forEach((r, i) => {
        txt += `[${i + 1}] ${r.source_filename}\n`;
        txt += `Model: ${r.model}\n`;
        txt += `Verdict: ${r.label} | AI: ${r.prob_ai.toFixed(1)}% | Human: ${r.prob_human.toFixed(1)}%\n`;
        txt += `AI Segments: ${r.high_ai_segments?.length || 0}/${r.num_chunks} chunks\n\n`;
      });
      const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
      url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `TextScan_BatchReport_${Date.now()}.txt`;
      link.click();
      link.remove();
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  };

  const exportBatchCSV = () => {
    if (batchResults.length === 0) return;
    let url: string | null = null;
    try {
      let csv = "Filename,AI_Probability,Human_Probability,Verdict,Model,Chunks_Analyzed\n";
      batchResults.forEach((r) => {
        const safeFname = (r.source_filename || "").replace(/"/g, '""');
        const safeVerdict = (r.label || "").replace(/"/g, '""');
        const safeModel = (r.model || "").replace(/"/g, '""');
        csv += `"${safeFname}",${r.prob_ai.toFixed(2)},${r.prob_human.toFixed(2)},"${safeVerdict}","${safeModel}",${r.num_chunks}\n`;
      });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `TextScan_BatchReport_${Date.now()}.csv`;
      link.click();
      link.remove();
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  };

  // ── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#0F172A] font-sans pb-28 sm:pb-36 selection:bg-[#4F46E5] selection:text-white">
      {/* ── SAAS TOP APPLICATION HEADER ── */}
      <SaaSTopNavbar
        wordsUsed={wordsUsed}
        wordsLimit={wordsLimit}
        currentPlan={currentPlan}
        onOpenPricing={() => setShowPricingModal(true)}
        onOpenApiKeys={() => setShowApiKeysModal(true)}
      />

      <div className="max-w-6xl mx-auto pt-6 px-6">
        {/* ── TAB NAV ── */}
        <NavigationTabs activeTab={activeTab} onSelectTab={handleSelectTab} />

        {/* ══════════════════════════════════════════════════════════════
            TAB 1 — WRITE / PASTE TEXT
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === "text" && (
          <div role="tabpanel" id="panel-text" aria-labelledby="tab-text" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              
              {/* LEFT: TEXT EDITOR & CONTROLS (DOMINANT HERO WORKBENCH - 7 COLS) */}
              <div className="lg:col-span-7">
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
                  historyCount={history.length}
                  onSetSample={setSample}
                  onOpenHistory={() => setShowHistory(true)}
                  onDetect={handleDetect}
                  onClear={handleClear}
                  addToast={addToast}
                />
              </div>

              {/* RIGHT: DOCKED INSPECTOR WORKBENCH (5 COLS) */}
              <div ref={resultRef} className="lg:col-span-5 flex flex-col gap-4">
                {loading ? (
                  /* AUTHENTIC PIPELINE EXECUTION TRACKER */
                  <div className="bg-white border border-black/[0.08] border-l-[3px] border-l-[#4F46E5] rounded-2xl p-5 sm:p-6 flex flex-col justify-between min-h-[380px] shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)]">
                    <div>
                      {/* Tracker Header */}
                      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="text-[#4F46E5] font-mono text-xs font-bold leading-none select-none">+</span>
                          <span className="font-mono text-[10px] font-bold text-[#4F46E5] uppercase tracking-widest">
                            FORENSIC PIPELINE ACTIVE
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#4F46E5] bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] animate-ping" />
                          Processing
                        </span>
                      </div>

                      {/* 4 Pipeline Stages */}
                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-100">
                          <div className="w-5 h-5 rounded-full bg-[#4F46E5] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            1
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#0F172A]">Text Partitioning</span>
                              <span className="font-mono text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded">Done</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {wordsCount} words partitioned into {numChunks} latent sliding window{numChunks > 1 ? "s" : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-indigo-50/50 border border-indigo-100">
                          <div className="w-5 h-5 rounded-full bg-[#4F46E5] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            2
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#4F46E5]">Attention Extraction</span>
                              <span className="font-mono text-[10px] text-[#4F46E5] font-semibold bg-white border border-indigo-100 px-1.5 py-0.2 rounded flex items-center gap-1">
                                <span className="w-1 h-1 rounded-full bg-[#4F46E5] animate-ping" /> Active
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5">
                              Evaluating RoBERTa contextual layers ({selectedModels.map(m => m.toUpperCase()).join(", ")})
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-100">
                          <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-500 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            3
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-500">Stylometric Correlation</span>
                              <span className="font-mono text-[10px] text-slate-400">Queued</span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Perplexity, burstiness variance, and syntactic entropy
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-100">
                          <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-500 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            4
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-500">Calibration &amp; SHA-256</span>
                              <span className="font-mono text-[10px] text-slate-400">Queued</span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Bayesian margin weighting &amp; audit trail
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar & Footer */}
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="relative h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="absolute left-0 top-0 h-full bg-[#4F46E5] rounded-full w-2/3 animate-pulse" />
                      </div>
                      <div className="flex justify-between items-center text-[10.5px] font-mono text-slate-500">
                        <span>Threshold: {threshold}%</span>
                        <span className="text-[#4F46E5] font-semibold">Correlating tensors...</span>
                      </div>
                    </div>
                  </div>
                ) : errorMsg ? (
                  <div className="bg-white border border-red-200 border-l-[3px] border-l-red-500 rounded-2xl p-6 shadow-sm">
                    <div className="flex items-center gap-3 text-red-600 font-bold text-sm">
                      <AlertCircle size={18} />
                      Connection error
                    </div>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">{errorMsg}</p>
                  </div>
                ) : resultData ? (
                  /* ── DOCKED INSPECTOR WORKBENCH (TABBED) ── */
                  <div className="space-y-3.5 animate-in fade-in duration-200">
                    {/* Segmented Tab Bar */}
                    <div className="flex items-center justify-between p-1 bg-slate-100/90 rounded-xl border border-black/[0.04]">
                      {(
                        [
                          { key: "overview", label: "Overview" },
                          { key: "sentences", label: "Sentences", count: activeDisplayResult?.high_ai_segments?.length },
                          { key: "linguistics", label: "Linguistics" },
                          { key: "progression", label: "Progression" },
                        ] as Array<{ key: "overview" | "sentences" | "linguistics" | "progression"; label: string; count?: number }>
                      ).map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setInspectorTab(t.key)}
                          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer text-center flex items-center justify-center gap-1 ${
                            inspectorTab === t.key
                              ? "bg-white text-[#0F172A] shadow-2xs"
                              : "text-slate-500 hover:text-[#0F172A]"
                          }`}
                        >
                          <span>{t.label}</span>
                          {t.count && t.count > 0 ? (
                            <span className="bg-rose-100 text-rose-700 text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold">
                              {t.count}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>

                    {/* Tab 1: OVERVIEW */}
                    {inspectorTab === "overview" && (
                      <div className="space-y-4">
                        {/* Non-English Guardrail Warning */}
                        {resultData?.linguistics?.language_info?.warning && (
                          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3.5 text-xs flex items-start gap-2.5 shadow-2xs">
                            <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold">Language Guardrail Notice:</span>{" "}
                              {resultData.linguistics.language_info.warning}
                            </div>
                          </div>
                        )}

                        {resultData.results && resultData.results.length > 1 ? (
                          /* MULTI-MODEL COMPARISON VIEW */
                          <div className="space-y-3">
                            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                              <div className="flex items-center gap-2">
                                <span className="text-[#4F46E5] font-mono text-xs font-bold leading-none select-none">+</span>
                                <span className="font-mono text-[10.5px] font-bold text-[#4F46E5] uppercase tracking-widest">
                                  Model Comparison
                                </span>
                                <span className="font-mono text-[9.5px] text-[#4F46E5] bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md font-semibold">
                                  {resultData.results.length} Engines Evaluated
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-slate-500">
                                {numChunks} fragment{numChunks > 1 ? "s" : ""}
                              </span>
                            </div>

                            <div className="space-y-3">
                              {resultData.results.map((resItem) => {
                                const mKey = resItem.model_key || "v2";
                                const label =
                                  mKey === "v2"
                                    ? "RoBERTa v2 (Multi-model)"
                                    : mKey === "v1"
                                    ? "RoBERTa v1 (ChatGPT)"
                                    : "Stylometric Random Forest";
                                return (
                                  <CompareCard
                                    key={mKey}
                                    result={resItem}
                                    modelLabel={label}
                                    onDownloadPDF={() => handleDownloadPDF(resItem, `Analysis_${mKey.toUpperCase()}`)}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          /* SINGLE MODEL VIEW */
                          resultData.results && resultData.results[0] && (
                            <SingleResultCard
                              result={resultData.results[0]}
                              threshold={threshold}
                              onDownloadPDF={() => handleDownloadPDF(resultData.results[0], "Analysis")}
                              onShare={() => {
                                setShareTargetResult(resultData.results[0]);
                                setShowShareModal(true);
                              }}
                            />
                          )
                        )}
                      </div>
                    )}

                    {/* Tab 2: SENTENCES */}
                    {inspectorTab === "sentences" && (
                      <HighlightedText
                        activeDisplayResult={activeDisplayResult}
                        threshold={threshold}
                        hoveredSegment={hoveredSegment}
                        setHoveredSegment={setHoveredSegment}
                      />
                    )}

                    {/* Tab 3: LINGUISTICS */}
                    {inspectorTab === "linguistics" && (
                      <LinguisticsPanel linguistics={resultData.linguistics} />
                    )}

                    {/* Tab 4: PROGRESSION */}
                    {inspectorTab === "progression" && (
                      <EvolutionChart activeDisplayResult={activeDisplayResult} threshold={threshold} />
                    )}
                  </div>
                ) : (
                  /* ── STUDIO WORKSPACE IDLE STATE ── */
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)] gap-4">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-slate-400" />
                          <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase text-slate-500">
                            {history.length > 0 ? "Recent Verifications" : "Awaiting Input Stream"}
                          </span>
                        </div>
                        {history.length > 0 ? (
                          <button
                            onClick={() => setShowHistory(true)}
                            className="font-mono text-[11px] text-slate-600 hover:text-slate-900 hover:underline font-medium cursor-pointer"
                          >
                            View all ({history.length})
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-medium">
                            Ready
                          </span>
                        )}
                      </div>

                      {history.length > 0 ? (
                        <div className="mt-2 space-y-0.5">
                          {recentHistory.map((item) => {
                            const primary = item.response.results?.[0];
                            const aiPct = primary?.prob_ai ?? 0;
                            const isAi = aiPct >= 50;
                            return (
                              <div
                                key={item.id}
                                onClick={() => {
                                  setText(item.response.results?.[0]?.all_segments?.map((s) => s.text).join(" ") || item.textSnippet);
                                  setResultData(item.response);
                                }}
                                className="p-2.5 rounded-xl hover:bg-slate-50 transition-all duration-150 cursor-pointer space-y-1 group active:scale-[0.99] border-b border-slate-100 last:border-b-0"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                                    <span className="tabular-nums">
                                      {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                    </span>
                                    <span className="text-slate-300">·</span>
                                    <span className="text-slate-500 uppercase text-[9.5px] font-semibold">
                                      {primary?.model_key?.toUpperCase() || "V2"}
                                    </span>
                                  </div>

                                  {/* High-Craft Micro-Meter & Label */}
                                  <div className="flex items-center gap-2">
                                    <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
                                      <div
                                        className={`h-full rounded-full transition-all duration-300 ${
                                          isAi ? "bg-rose-500" : "bg-emerald-500"
                                        }`}
                                        style={{ width: `${Math.max(8, Math.min(100, isAi ? aiPct : 100 - aiPct))}%` }}
                                      />
                                    </div>
                                    <span
                                      className={`font-mono tabular-nums text-[11px] font-medium ${
                                        isAi ? "text-rose-600" : "text-emerald-700"
                                      }`}
                                    >
                                      {isAi ? "AI" : "Human"} {aiPct.toFixed(0)}%
                                    </span>
                                  </div>
                                </div>
                                <p className="text-[12.5px] text-slate-600 font-normal leading-snug line-clamp-1 group-hover:text-slate-900 transition-colors">
                                  {item.textSnippet}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-3.5 space-y-3">
                          <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/80 text-xs text-slate-600 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                <span className="text-slate-400 font-bold">+</span>
                                Verification Pipeline
                              </div>
                              <span className="font-mono text-[9.5px] text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-medium">
                                v2.4 Ready
                              </span>
                            </div>
                            <p className="leading-relaxed text-[11.5px] text-slate-500">
                              Transformer attention weights paired with stylometric burstiness profiling to detect synthetic generation artifacts.
                            </p>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400">
                              Quick-load benchmark sample:
                            </span>
                            <div className="grid grid-cols-1 gap-1.5">
                              {[
                                { type: "ai" as const, title: "GPT-4 Astrophysics", desc: "Uniform syntactic flow, synthetic markers" },
                                { type: "human" as const, title: "Human Physics Paper", desc: "High lexical burstiness, natural rhythm" },
                                { type: "hybrid" as const, title: "50/50 Mixed Origin", desc: "Human baseline with injected AI passages" },
                              ].map((sample) => (
                                <button
                                  key={sample.type}
                                  onClick={() => setSample(sample.type)}
                                  className="text-left p-2.5 rounded-xl border border-slate-200/80 hover:border-slate-400 bg-white hover:bg-slate-50/70 active:scale-[0.99] transition-all cursor-pointer group shadow-2xs"
                                >
                                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900 group-hover:text-slate-900 transition-colors">
                                    <span>{sample.title}</span>
                                    <span className="font-mono text-[9.5px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                                      Load
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {sample.desc}
                                  </p>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end text-[11px] text-slate-500">
                      <span className="font-mono text-[10px] text-slate-400 font-medium bg-slate-50 border border-slate-200/80 px-1.5 py-0.5 rounded">
                        ⌘/Ctrl + ↵
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 2 — BATCH FILE UPLOAD
        ══════════════════════════════════════════════════════════════ */}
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
            onDownloadPDF={handleDownloadPDF}
          />
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 3 — MODEL GUIDE
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === "guide" && <ModelGuideTab />}

        {/* ══════════════════════════════════════════════════════════════
            TAB 4 — PERFORMANCE METRICS & BENCHMARKS
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === "metrics" && <BenchmarkMetricsTab />}

      </div>

      {/* ── HISTORY DRAWER ── */}
      <HistoryDrawer
        showHistory={showHistory}
        setShowHistory={setShowHistory}
        history={history}
        clearHistory={clearHistory}
        onRestore={(entry) => {
          setText(entry.fullText || entry.textSnippet);
          setResultData(entry.response);
          setErrorMsg(null);
        }}
      />

      {/* ── SAAS MODALS ── */}
      <PricingModal
        isOpen={showPricingModal}
        onClose={() => setShowPricingModal(false)}
        currentPlan={currentPlan}
        onSelectPlan={(plan) => {
          setCurrentPlan(plan);
          if (plan === "Pro Researcher") setWordsLimit(150000);
          else if (plan === "Institutional & Lab") setWordsLimit(2000000);
          addToast(`Subscription updated to ${plan}.`, "success");
        }}
      />

      <ApiKeysModal
        isOpen={showApiKeysModal}
        onClose={() => setShowApiKeysModal(false)}
        apiBaseUrl={API_BASE}
        onToast={addToast}
      />

      <ShareReportModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        result={shareTargetResult}
        onToast={addToast}
      />
    </div>
  );
}
