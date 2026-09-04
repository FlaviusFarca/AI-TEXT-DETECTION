"use client";

import React, { useState, useRef, useEffect } from "react";
import axios from "axios";
import { AlertCircle, FileCheck, Clock } from "lucide-react";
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
import { HeroBanner } from "./components/HeroBanner";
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

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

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

  // ── Derived metrics ──────────────────────────────────────────────────────
  const wordsCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charsCount = text.length;
  const readTime = Math.max(1, Math.ceil(wordsCount / 200));
  const tokensCount = Math.ceil(wordsCount * 1.3);
  const numChunks = Math.max(1, Math.ceil(tokensCount / 126));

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

  const handleDetect = async () => {
    const reqId = ++activeDetectReqId.current;
    if (!text.trim() || selectedModels.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await axios.post(`${API_BASE}/api/detect`, {
        text,
        models: selectedModels,
        threshold: threshold / 100,
      });
      if (reqId !== activeDetectReqId.current) return;
      setResultData(res.data);
      if (res.data.results && res.data.results.length > 0) {
        setCompareActiveModel(res.data.results[0].model_key || "v2");
      }
      addEntry(text, res.data);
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
    try {
      const response = await axios.post(
        `${API_BASE}/api/generate-pdf`,
        { result: resItem, filename },
        { responseType: "blob" }
      );
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `TextScan_Report_${filename}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      addToast("PDF report downloaded.", "success");
    } catch (e: any) {
      console.error(e);
      const msg = extractErrorMessage(e, "Could not generate PDF report. Check backend.");
      addToast(msg, "error");
    }
  };

  // ── File upload handlers ─────────────────────────────────────────────────
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) formData.append("files", files[i]);
    try {
      const res = await axios.post(`${API_BASE}/api/parse-files`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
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
      const items = toRun.map((f) => ({ filename: f.filename, text: f.text }));
      setBatchProgress(50);
      const res = await axios.post(`${API_BASE}/api/batch-detect`, {
        items,
        models: selectedModels,
        threshold: batchThreshold / 100,
      });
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
    let txt = `TextScan Batch Analysis Report\nGenerated: ${new Date().toLocaleString()}\nThreshold: ${batchThreshold}%\n\n`;
    batchResults.forEach((r, i) => {
      txt += `[${i + 1}] ${r.source_filename}\n`;
      txt += `Model: ${r.model}\n`;
      txt += `Verdict: ${r.label} | AI: ${r.prob_ai.toFixed(1)}% | Human: ${r.prob_human.toFixed(1)}%\n`;
      txt += `AI Segments: ${r.high_ai_segments?.length || 0}/${r.num_chunks} chunks\n\n`;
    });
    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `TextScan_BatchReport_${Date.now()}.txt`;
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const exportBatchCSV = () => {
    if (batchResults.length === 0) return;
    let csv = "Filename,AI_Probability,Human_Probability,Verdict,Model,Chunks_Analyzed\n";
    batchResults.forEach((r) => {
      const safeFname = (r.source_filename || "").replace(/"/g, '""');
      const safeVerdict = (r.label || "").replace(/"/g, '""');
      const safeModel = (r.model || "").replace(/"/g, '""');
      csv += `"${safeFname}",${r.prob_ai.toFixed(2)},${r.prob_human.toFixed(2)},"${safeVerdict}","${safeModel}",${r.num_chunks}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `TextScan_BatchReport_${Date.now()}.csv`;
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  // ── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F1F5F9] bg-forensic-grid text-[#0F172A] font-sans pb-0 selection:bg-[#0052CC] selection:text-white">
      {/* ── SAAS TOP APPLICATION HEADER ── */}
      <SaaSTopNavbar
        wordsUsed={wordsUsed}
        wordsLimit={wordsLimit}
        currentPlan={currentPlan}
        onOpenPricing={() => setShowPricingModal(true)}
        onOpenApiKeys={() => setShowApiKeysModal(true)}
      />

      <div className="max-w-6xl mx-auto pt-6 px-6">

        {/* ── HERO BANNER & 4-METRIC TRUST STRIP ── */}
        <HeroBanner />

        {/* ── TAB NAV ── */}
        <NavigationTabs activeTab={activeTab} onSelectTab={setActiveTab} />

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

              {/* RIGHT: RESULT PANEL (5 COLS) */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                {loading ? (
                  /* SKELETON LOADER STATE */
                  <div className="bg-white border border-[#CBD5E1] border-l-4 border-l-[#0052CC] rounded-2xl p-6 flex flex-col justify-between min-h-[380px] animate-pulse">
                    <div className="flex justify-between items-center">
                      <div className="h-4 w-32 bg-[#F0F7FF] rounded-md" />
                      <div className="h-5 w-24 bg-slate-100 rounded-md" />
                    </div>
                    <div className="text-center py-6 space-y-3">
                      <div className="h-16 w-36 bg-slate-100 rounded-xl mx-auto" />
                      <div className="h-3.5 w-52 bg-slate-100 rounded-md mx-auto" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-2 w-full bg-slate-100 rounded-full" />
                      <div className="flex justify-between">
                        <div className="h-3 w-16 bg-slate-100 rounded" />
                        <div className="h-3 w-16 bg-slate-100 rounded" />
                      </div>
                    </div>
                    <div className="pt-3 border-t border-[#E2E8F0] flex justify-between items-center">
                      <div className="h-3 w-28 bg-slate-100 rounded" />
                      <div className="h-8 w-28 bg-[#F0F7FF] rounded-xl" />
                    </div>
                  </div>
                ) : errorMsg ? (
                  <div className="bg-white border border-rose-200 border-l-4 border-l-rose-600 rounded-2xl p-6">
                    <div className="flex items-center gap-3 text-rose-600 font-bold text-sm">
                      <AlertCircle size={18} />
                      Connection error
                    </div>
                    <p className="text-xs text-[#475569] mt-2 leading-relaxed">{errorMsg}</p>
                  </div>
                ) : resultData ? (
                  <div className="space-y-4">
                    {/* Non-English Language Guardrail Warning */}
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
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-bold text-[#52637D] uppercase tracking-wider">
                            Model Comparison ({resultData.results.length} active models)
                          </div>
                        <span className="text-[11px] font-mono text-[#52637D] bg-white border border-[#C8D6EB] px-2.5 py-0.5 rounded-md shadow-2xs">
                          {numChunks} fragment{numChunks > 1 ? "s" : ""}
                        </span>
                      </div>

                      <div className={`grid gap-4 ${resultData.results.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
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
              ) : (
                  /* FUNCTIONAL WORKSPACE IDLE STATE: RECENT VERIFICATIONS OR READINESS */
                  <div className="bg-white border border-[#CBD5E1] border-l-4 border-l-[#0052CC] rounded-2xl p-5 flex flex-col justify-between min-h-[380px] gap-3">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                        <div className="flex items-center gap-2">
                          <Clock size={15} className="text-[#0052CC]" />
                          <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase text-[#64748B]">
                            Recent Verifications
                          </span>
                        </div>
                        {history.length > 0 ? (
                          <button
                            onClick={() => setShowHistory(true)}
                            className="font-mono text-[11px] text-[#0052CC] hover:underline font-medium cursor-pointer"
                          >
                            View all ({history.length})
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-[#0052CC] bg-[#F0F7FF] border border-[#0052CC]/20 px-2 py-0.5 rounded-md font-medium">
                            Ready
                          </span>
                        )}
                      </div>

                      {history.length > 0 ? (
                        <div className="mt-3 space-y-2">
                          {history.slice(0, 3).map((item) => {
                            const primary = item.response.results?.[0];
                            const aiPct = primary?.prob_ai ?? 0;
                            const isAi = aiPct >= 50;
                            return (
                              <div
                                key={item.id}
                                onClick={() => {
                                  setText(item.response.results?.[0]?.all_segments?.map(s => s.text).join(" ") || item.textSnippet);
                                  setResultData(item.response);
                                }}
                                className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0052CC] transition-all cursor-pointer space-y-1 group"
                              >
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-mono text-[#64748B]">
                                    {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                  </span>
                                  <span
                                    className={`font-semibold px-1.5 py-0.2 rounded text-[10px] ${
                                      isAi ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"
                                    }`}
                                  >
                                    {isAi ? "AI" : "Human"} ({aiPct.toFixed(0)}%)
                                  </span>
                                </div>
                                <p className="text-xs text-[#0F172A] line-clamp-1 italic group-hover:text-[#0052CC] transition-colors">
                                  &ldquo;{item.textSnippet}&rdquo;
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          <div className="p-3 rounded-xl bg-[#F8FAFC] border-y border-r border-[#E2E8F0] border-l-2 border-l-[#0052CC] text-xs text-[#475569] space-y-1">
                            <div className="font-bold text-[#0F172A]">Workspace Ready</div>
                            <p className="leading-relaxed">
                              Paste an article, essay, or academic fragment on the left to evaluate neural generation probabilities.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B] font-normal">
                      <span>Select a sample or paste text to evaluate</span>
                      <span className="font-mono text-[10.5px] text-[#0052CC] font-medium bg-[#F0F7FF] border border-[#0052CC]/20 px-2 py-0.5 rounded-md">Ctrl + Enter</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* EXPANDED ANALYSIS SECTIONS (WHEN RESULTS READY) */}
            {resultData && (
              <div ref={resultRef} className="pt-2 space-y-8 animate-in fade-in duration-300">
                {/* DOMAIN-SPECIFIC FORENSIC EVIDENCE SEPARATOR WITH CENTERED MONO LABEL */}
                <div className="relative py-3 select-none">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-dashed border-[#CBD5E1]" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-[#F1F5F9] px-4 font-mono text-[10px] font-semibold tracking-[0.2em] uppercase text-[#64748B] flex items-center gap-2">
                      <span className="text-[#0052CC] font-bold">+</span>
                      FORENSIC EVIDENCE &amp; ATTRIBUTION HEADS
                      <span className="text-[#0052CC] font-bold">+</span>
                    </span>
                  </div>
                </div>
                {/* 1. HIGHLIGHTED TEXT INSPECTOR */}
                <HighlightedText
                  activeDisplayResult={activeDisplayResult}
                  threshold={threshold}
                  hoveredSegment={hoveredSegment}
                  setHoveredSegment={setHoveredSegment}
                />

                {/* 2. STYLISTIC & LINGUISTIC INSIGHTS (XAI) */}
                <LinguisticsPanel linguistics={resultData.linguistics} />

                {/* 3. SEQUENTIAL PROGRESSION CHART */}
                <EvolutionChart activeDisplayResult={activeDisplayResult} threshold={threshold} />
              </div>
            )}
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

      {/* ── FOOTER ── */}
      <footer className="border-t border-[#D5E1F2] mt-16 py-6 text-center text-xs text-[#64748B]">
        <p className="font-semibold text-[#0B1E3B]">
          TextScan · Neural (RoBERTa) &amp; Stylometric Forensics
        </p>
        <p className="text-[11px] text-[#64748B] mt-0.5">
          Validated against RAID &amp; HC3 benchmark corpora
        </p>
      </footer>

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
