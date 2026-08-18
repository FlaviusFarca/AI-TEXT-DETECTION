"use client";

import React, { useState, useRef, useCallback } from "react";
import axios from "axios";
import {
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Trash2,
  UploadCloud,
  FileText,
  Download,
  Info,
  BarChart2,
  Check,
  AlertCircle,
  FileCheck,
  Cpu,
  Sparkles,
  Scan,
  Loader2,
  Copy,
  X,
  Clock,
  ChevronUp,
  AlertTriangle,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";
import type {
  DetectionResponse,
  DetectionResult,
  BatchResult,
  LoadedFile,
  HistoryEntry,
  TextSegment,
} from "./types";
import { useToast } from "./components/Toast";
import { useAnalysisHistory } from "./hooks/useAnalysisHistory";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

// ─────────────────────────────────────────────────────────────────────────────
// SAMPLE TEXT PRESETS
// ─────────────────────────────────────────────────────────────────────────────
const SAMPLES = {
  ai:
    "Nonlinear hydrodynamic models incorporating turbulent convection and radiative transport " +
    "reproduce the observed period ratios with high fidelity across galactic halo populations. " +
    "The amplitude modulation patterns suggest resonant coupling between fundamental and overtone " +
    "modes through parametric instabilities, consistent with theoretical predictions for stars near " +
    "the horizontal branch transition mass. Phase-folded light curves constrain metallicity-dependent " +
    "opacities and turbulent pressure contributions, enabling high-precision mass determinations.",
  human:
    "Electron emission from the negative electron affinity surface of hydrogen-terminated, " +
    "boron-doped diamond in the 100 orientation is investigated using angle-resolved photoemission " +
    "spectroscopy. Measurements using 16 eV synchrotron and 6 eV laser light are compared and found " +
    "to show a significant failure of the sudden approximation. While high-energy photoemission " +
    "yields limited information, low-energy laser observations reveal that the emission results " +
    "from a Franck-Condon mechanism coupling conduction band electrons directly into the vacuum.",
  hybrid:
    "Photosynthesis is a vital biological process used by plants and algae to convert solar light energy " +
    "into chemical energy stored in carbohydrate molecules. However, the subsequent molecular signaling " +
    "pathways and quantum coherence effects in light-harvesting antenna complexes exhibit non-classical " +
    "energy dissipation dynamics that have puzzled biophysicists for decades.",
};

// ─────────────────────────────────────────────────────────────────────────────
// CONFIDENCE HELPER
// ─────────────────────────────────────────────────────────────────────────────
function getConfidence(probAi: number, probHuman: number) {
  const margin = Math.abs(probAi - probHuman);
  if (margin >= 30) return { label: "High Confidence", color: "text-emerald-600 bg-emerald-50 border-emerald-200" };
  if (margin >= 15) return { label: "Medium Confidence", color: "text-amber-600 bg-amber-50 border-amber-200" };
  return { label: "Low Confidence", color: "text-red-600 bg-red-50 border-red-200" };
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN PAGE COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function Home() {
  const { addToast } = useToast();
  const { history, addEntry, clearHistory } = useAnalysisHistory();

  // Tab navigation
  const [activeTab, setActiveTab] = useState<"text" | "file" | "guide" | "metrics">("text");

  // Tab 1 — Text analysis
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

  // Tab 2 — Batch file analysis
  const [loadedFiles, setLoadedFiles] = useState<LoadedFile[]>([]);
  const [selectedFileIndices, setSelectedFileIndices] = useState<number[]>([]);
  const [batchThreshold, setBatchThreshold] = useState(50);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchResults, setBatchResults] = useState<BatchResult[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Derived metrics ──────────────────────────────────────────────────────
  const wordsCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charsCount = text.length;
  const readTime = Math.max(1, Math.ceil(wordsCount / 200));
  const tokensCount = Math.ceil(wordsCount * 1.3);
  const numChunks = Math.max(1, Math.ceil(tokensCount / 126));

  const activeDisplayResult = resultData
    ? (resultData.results.find((r) => r.model_key === compareActiveModel) || resultData.results[0])
    : null;

  // ── Handlers ─────────────────────────────────────────────────────────────
  const setSample = (type: "ai" | "human" | "hybrid") => {
    setText(SAMPLES[type]);
    setResultData(null);
    setErrorMsg(null);
  };

  const handleDetect = async () => {
    if (!text.trim() || selectedModels.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await axios.post(`${API_BASE}/api/detect`, {
        text,
        models: selectedModels,
        threshold: threshold / 100,
      });
      setResultData(res.data);
      if (res.data.results && res.data.results.length > 0) {
        setCompareActiveModel(res.data.results[0].model_key || "v2");
      }
      addEntry(text, res.data);
      addToast(
        selectedModels.length > 1
          ? `Comparative analysis complete (${selectedModels.length} models).`
          : "Analysis complete.",
        "success"
      );
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    } catch (err) {
      console.error(err);
      const msg = "Analysis failed. Make sure the backend server is running on port 8000.";
      setErrorMsg(msg);
      addToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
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
      addToast("PDF report downloaded.", "success" );
    } catch (e) {
      console.error(e);
      addToast("Could not generate PDF report. Check backend.", "error");
    }
  };

  // ── File upload ──────────────────────────────────────────────────────────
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
      setSelectedFileIndices(updated.map((_, i) => i));
      addToast(`${newFiles.length} file(s) loaded successfully.`, "success");
    } catch (e) {
      console.error(e);
      addToast("Failed to parse uploaded files. Check file format.", "error");
    }
  };

  const handleRemoveFile = (idx: number) => {
    const updated = loadedFiles.filter((_, i) => i !== idx);
    setLoadedFiles(updated);
    setSelectedFileIndices(updated.map((_, i) => i));
  };

  // ── Batch analysis — per-file sequential for real progress ───────────────
  const handleBatchDetect = async () => {
    const toRun = selectedFileIndices.map((i) => loadedFiles[i]).filter(Boolean);
    if (toRun.length === 0 || selectedModels.length === 0) return;
    setBatchLoading(true);
    setBatchProgress(0);
    const results: BatchResult[] = [];
    try {
      for (let i = 0; i < toRun.length; i++) {
        setBatchProgress(Math.round((i / toRun.length) * 100));
        const res = await axios.post(`${API_BASE}/api/detect`, {
          text: toRun[i].text,
          models: selectedModels,
          threshold: batchThreshold / 100,
        });
        const fileResults = res.data.results || [];
        fileResults.forEach((r: any) => {
          const suffix = fileResults.length > 1 ? ` [${(r.model_key || "").toUpperCase()}]` : "";
          results.push({ ...r, source_filename: `${toRun[i].filename}${suffix}` });
        });
      }
      setBatchProgress(100);
      setBatchResults(results);
      addToast(`${results.length} report(s) generated successfully.`, "success");
    } catch (e) {
      console.error(e);
      addToast("Batch analysis failed on one or more files.", "error");
    } finally {
      setBatchLoading(false);
    }
  };

  const handleClearBatch = () => {
    setLoadedFiles([]);
    setSelectedFileIndices([]);
    setBatchResults([]);
    setBatchProgress(0);
  };

  // ── Batch exports ────────────────────────────────────────────────────────
  const exportBatchTXT = () => {
    if (batchResults.length === 0) return;
    let txt = `TEXTSCAN — BATCH REPORT\nGenerated: ${new Date().toLocaleString()}\n${"=".repeat(50)}\n\n`;
    batchResults.forEach((r, i) => {
      txt += `File ${i + 1}: ${r.source_filename}\nVerdict: ${r.label}\nAI Probability: ${r.prob_ai.toFixed(2)}%\nHuman Probability: ${r.prob_human.toFixed(2)}%\nModel: ${r.model}\nFragments: ${r.num_chunks}\n\n`;
    });
    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `TextScan_BatchReport_${Date.now()}.txt`;
    link.click();
  };

  const exportBatchCSV = () => {
    if (batchResults.length === 0) return;
    let csv = "Filename,AI Probability (%),Human Probability (%),Result Label,Model Used,Analyzed Fragments\n";
    batchResults.forEach((r) => {
      csv += `"${r.source_filename}",${r.prob_ai.toFixed(2)},${r.prob_human.toFixed(2)},"${r.label}","${r.model}",${r.num_chunks}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `TextScan_BatchReport_${Date.now()}.csv`;
    link.click();
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F4F7FC] bg-grid-pattern text-[#0B1E3B] font-sans pb-0 selection:bg-[#3B49DF] selection:text-white">
      <div className="max-w-6xl mx-auto pt-8 px-6">

        {/* ── HERO CARD ── */}
        <div className="hero-gradient-bg border border-[#C5D7F0] rounded-2xl p-7 md:p-8 mb-5 shadow-xs relative overflow-hidden">
          <div className="text-[11px] font-mono font-bold text-[#3B49DF] tracking-widest uppercase mb-2 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#3B49DF] animate-pulse" />
            Linguistic Forensics
          </div>
          <h1 className="font-display text-3xl md:text-[36px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
            AI Generated Text Detection
          </h1>
          <p className="text-sm font-medium text-[#52637D] mt-2">
            <span className="font-semibold text-[#0B1E3B]">Neural (RoBERTa) & Stylometric Forensics</span> · Binary
            classification, Human / AI
          </p>
        </div>

        {/* ── TRUST STRIP / BENCHMARK BANNER (4 METRICS) ── */}
        <div className="bg-white border border-[#C8D6EB] rounded-2xl p-5 shadow-xs mb-6 text-sm">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-0 lg:divide-x divide-[#D5E1F2]">
            {/* Metric 1 */}
            <div className="flex items-center gap-3 lg:px-4 first:pl-1">
              <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
                96.1%
              </span>
              <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
                accuracy on GPT-4 (RAID benchmark)
              </span>
            </div>

            {/* Metric 2 */}
            <div className="flex items-center gap-3 lg:px-4">
              <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
                88.5%
              </span>
              <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
                cross-model generalization (11 LLMs)
              </span>
            </div>

            {/* Metric 3 */}
            <div className="flex items-center gap-3 lg:px-4">
              <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
                99.6%
              </span>
              <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
                in-domain accuracy (HC3 dataset)
              </span>
            </div>

            {/* Metric 4 */}
            <div className="flex items-center gap-3 lg:px-4 last:pr-1">
              <span className="font-display text-3xl md:text-[34px] font-extrabold text-[#0B1E3B] tracking-tight leading-none">
                3
              </span>
              <span className="text-xs font-medium text-[#52637D] max-w-[130px] leading-snug">
                forensics engines (Neural &amp; Stylometric)
              </span>
            </div>
          </div>
        </div>

        {/* ── TAB NAV ── */}
        <div role="tablist" aria-label="Detection sections" className="flex gap-2 border-b border-[#C8D6EB] mb-7 px-1 pb-1 overflow-x-auto">
          {(
            [
              { key: "text", label: "Write / Paste text" },
              { key: "file", label: "Upload file" },
              { key: "guide", label: "Model Guide" },
              { key: "metrics", label: "Performance Metrics" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              role="tab"
              aria-selected={activeTab === key}
              aria-controls={`panel-${key}`}
              id={`tab-${key}`}
              onClick={() => setActiveTab(key)}
              className={`px-4 py-2.5 text-sm whitespace-nowrap cursor-pointer rounded-lg transition-colors duration-200 ${
                activeTab === key
                  ? "bg-white text-[#3B49DF] font-bold shadow-2xs border border-[#C8D6EB] border-b-2 border-b-[#3B49DF]"
                  : "text-[#52637D] hover:text-[#3B49DF] hover:bg-indigo-50/50 font-medium border border-transparent"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ══════════════════════════════════════════════════════════════
            TAB 1 — WRITE / PASTE TEXT
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === "text" && (
          <div
            role="tabpanel"
            id="panel-text"
            aria-labelledby="tab-text"
            className="space-y-8"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

              {/* ── LEFT PANEL: INPUT ── */}
              <div className="flex flex-col gap-4">

                {/* SAMPLE CHIPS + HISTORY TOGGLE */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-medium text-[#64748B] mr-1">Load sample:</span>
                  {(["ai", "human", "hybrid"] as const).map((type) => (
                    <button
                      key={type}
                      onClick={() => setSample(type)}
                      className="text-[11px] font-normal py-1 px-3 rounded-full border border-[#D5E1F2] bg-[#F8FAFC] hover:border-indigo-300 hover:bg-indigo-50/30 text-[#64748B] hover:text-[#3B49DF] transition-all duration-200 cursor-pointer shadow-2xs capitalize"
                    >
                      {type === "ai" ? "AI text" : type === "human" ? "Human text" : "Hybrid text"}
                    </button>
                  ))}

                  {history.length > 0 && (
                    <button
                      onClick={() => setShowHistory((p) => !p)}
                      className="ml-auto flex items-center gap-1 text-[11px] font-medium text-[#52637D] hover:text-[#3B49DF] transition-colors cursor-pointer"
                    >
                      <Clock size={12} />
                      Recent ({history.length})
                      {showHistory ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                    </button>
                  )}
                </div>

                {/* HISTORY PANEL */}
                {showHistory && history.length > 0 && (
                  <div className="bg-white border border-[#C8D6EB] rounded-xl p-3 space-y-2 shadow-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-[#52637D] uppercase tracking-wider">
                        Recent analyses
                      </span>
                      <button
                        onClick={clearHistory}
                        className="text-[10px] text-[#9AA7C0] hover:text-red-500 transition-colors cursor-pointer"
                      >
                        Clear all
                      </button>
                    </div>
                    {history.map((entry: HistoryEntry) => (
                      <div
                        key={entry.id}
                        className="flex items-center gap-3 p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F5] text-xs"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            entry.aiPct > 30 ? "bg-red-400" : "bg-emerald-400"
                          }`}
                        />
                        <span className="flex-1 truncate text-[#0B1E3B] font-medium">
                          {entry.textPreview}
                        </span>
                        <span className="shrink-0 font-mono font-bold text-[#52637D]">
                          {entry.aiPct.toFixed(0)}% AI
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* TEXTAREA */}
                <div className="bg-white border border-[#C8D6EB] rounded-xl overflow-hidden shadow-xs focus-within:border-[#3B49DF] focus-within:ring-4 focus-within:ring-[#3B49DF]/10 transition-all duration-200">
                  <textarea
                    className="w-full h-[220px] p-4 resize-none focus:outline-none text-[14px] leading-relaxed text-[#0B1E3B] placeholder-[#9AA7C0] font-sans"
                    placeholder="Paste or write the text you want to analyze..."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim() && !loading) {
                        handleDetect();
                      }
                    }}
                  />
                  <div className="flex items-center justify-between px-3.5 py-2 border-t border-[#E2E8F5] bg-[#FAFBFC] text-[11px] text-[#64748B]">
                    <span>
                      {wordsCount > 0 ? (
                        <>
                          <span className="font-semibold text-[#0B1E3B]">{wordsCount}</span> words
                          {wordsCount < 80 && (
                            <span className="text-amber-600 font-medium ml-1.5">
                              (80+ recommended for full forensic depth)
                            </span>
                          )}
                        </>
                      ) : (
                        "Ready for English text"
                      )}
                    </span>
                    <span className="text-[#94A3B8] font-mono text-[10px]">
                      {charsCount} chars
                    </span>
                  </div>
                </div>

                {/* METRICS STRIP */}
                <div className="bg-gray-50/70 border border-gray-200 rounded-xl py-2.5 px-0 flex items-center divide-x divide-gray-200 shadow-2xs">
                  {[
                    {
                      label: "Tokens",
                      value: text.trim() ? (
                        <>
                          {tokensCount}{" "}
                          <span className="text-[10px] text-[#64748B] font-normal">
                            ({numChunks}f)
                          </span>
                        </>
                      ) : (
                        "—"
                      ),
                    },
                    {
                      label: "Words",
                      value: wordsCount ? (
                        <span>
                          {wordsCount}
                          {wordsCount < 80 && (
                            <span className="text-[10px] text-amber-600 block font-normal -mt-0.5">
                              &lt; 80 rec.
                            </span>
                          )}
                        </span>
                      ) : (
                        "—"
                      ),
                    },
                    { label: "Chars", value: charsCount || "—" },
                    {
                      label: "Read Time",
                      value: text.trim() ? `~${readTime} min` : "—",
                    },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex-1 text-center py-0.5 px-1">
                      <div className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
                        {label}
                      </div>
                      <div className="font-mono text-xs md:text-sm font-bold text-[#0B1E3B] mt-0.5">
                        {value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* ACTIVE MODELS (MULTI-SELECT CHECKLIST) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-bold text-[#52637D] uppercase tracking-wider">
                      Active Models ({selectedModels.length} selected)
                    </div>
                    {selectedModels.length > 1 && (
                      <span className="text-[10px] font-semibold text-[#3B49DF] bg-[#EEF2FF] px-2 py-0.5 rounded-md">
                        Comparison Mode Active
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { key: "v2", name: "RoBERTa v2", sub: "5 AI models (Default)" },
                      { key: "v1", name: "RoBERTa v1", sub: "ChatGPT only" },
                      { key: "rf", name: "Stylometric RF", sub: "Statistical baseline" },
                    ].map(({ key, name, sub }) => {
                      const isChecked = selectedModels.includes(key);
                      return (
                        <label
                          key={key}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all duration-150 cursor-pointer select-none active:scale-[0.99] ${
                            isChecked
                              ? "bg-[#EEF2FF]/80 border-[#3B49DF] shadow-xs ring-1 ring-[#3B49DF]/20"
                              : "bg-white border-[#C8D6EB] hover:border-[#3B49DF]/50 hover:bg-[#F8FAFC] hover:shadow-2xs"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedModels([...selectedModels, key]);
                              } else {
                                if (selectedModels.length > 1) {
                                  setSelectedModels(selectedModels.filter((m) => m !== key));
                                } else {
                                  addToast("At least one model must remain selected.", "info");
                                }
                              }
                            }}
                            className="mt-0.5 rounded accent-[#3B49DF] cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-[#0B1E3B] leading-tight truncate">{name}</div>
                            <div className="text-[10px] text-[#52637D] mt-0.5 leading-snug">{sub}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* ADVANCED SETTINGS */}
                <div className="bg-white border border-[#C8D6EB] rounded-xl overflow-hidden shadow-2xs">
                  <button
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    className="w-full p-3 flex items-center justify-between text-xs font-semibold text-[#0B1E3B] hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {showAdvanced ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      Advanced Detection Settings
                    </span>
                    <span className="text-[11px] font-mono font-bold text-[#3B49DF] bg-[#EEF2FF] px-2 py-0.5 rounded-md">
                      Threshold: {threshold}%
                    </span>
                  </button>
                  {showAdvanced && (
                    <div className="p-4 border-t border-[#E2E8F5] bg-[#FBFCFF] space-y-3">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-medium text-[#52637D]">Decision Threshold (%)</span>
                        <span className="font-mono font-bold text-[#3B49DF]">{threshold}%</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="99"
                        value={threshold}
                        onChange={(e) => setThreshold(Number(e.target.value))}
                        className="w-full accent-[#3B49DF] cursor-pointer"
                      />
                      <p className="text-[11px] text-[#52637D] leading-relaxed">
                        Any text fragment with AI probability &ge; this threshold is flagged as artificially generated.
                      </p>
                    </div>
                  )}
                </div>

                {/* ACTION BUTTONS */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    onClick={handleDetect}
                    disabled={loading || !text.trim()}
                    className="bg-[#3B49DF] hover:bg-[#2F3AB2] disabled:bg-[#EEF2FF] disabled:text-[#9AA7C0] disabled:border-[#D5E1F2] text-white border border-[#2F3AB2] font-semibold text-sm py-3 px-5 rounded-xl shadow-md shadow-[#3B49DF]/20 hover:shadow-lg hover:shadow-[#3B49DF]/25 transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      "Detect text"
                    )}
                  </button>
                  <button
                    onClick={handleClear}
                    className="bg-white hover:bg-gray-50 hover:border-gray-300 text-[#52637D] hover:text-[#0B1E3B] border border-[#C8D6EB] font-medium text-sm py-3 px-5 rounded-xl transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                  >
                    Clear text
                  </button>
                </div>
              </div>

              {/* ── RIGHT PANEL: RESULT ── */}
              <div className="flex flex-col gap-4">
                {errorMsg ? (
                  /* ERROR STATE */
                  <div className="bg-white border border-red-200 rounded-2xl p-7 shadow-xs">
                    <div className="flex flex-col items-center justify-center text-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center">
                        <AlertCircle size={28} className="text-red-400 stroke-[1.5]" />
                      </div>
                      <div className="font-display text-base font-bold text-[#0B1E3B]">
                        Analysis failed
                      </div>
                      <p className="text-xs text-[#52637D] max-w-[260px] leading-relaxed">
                        {errorMsg}
                      </p>
                      <button
                        onClick={handleDetect}
                        disabled={loading || !text.trim()}
                        className="mt-2 bg-[#3B49DF] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#2F3AB2] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                ) : !resultData ? (
                  /* EMPTY STATE */
                  <div className="bg-white border border-[#C8D6EB] rounded-2xl p-7 shadow-xs">
                    <div className="text-[11px] font-mono font-bold text-[#52637D] uppercase tracking-wider mb-5 flex items-center justify-between">
                      <span>Result</span>
                      <span className="text-[10px] font-sans text-[#9AA7C0] font-medium">Awaiting Input</span>
                    </div>

                    <div className="flex flex-col items-center justify-center my-5 text-center">
                      <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-b from-[#EEF2FF] to-[#E0E7FE] border border-[#C8D6EB] flex items-center justify-center mb-3.5 shadow-xs">
                        <div className="absolute inset-0 rounded-2xl border border-[#3B49DF]/25 animate-pulse" />
                        <div className="relative flex items-center justify-center">
                          <FileText size={34} className="text-[#3B49DF] stroke-[1.6]" />
                          <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#3B49DF] border-2 border-white animate-ping" />
                          <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#3B49DF] border-2 border-white" />
                        </div>
                      </div>
                      <div className="font-display text-lg font-bold text-[#0B1E3B]">
                        Ready to analyze
                      </div>
                      <p className="text-xs text-[#52637D] max-w-[260px] mt-1.5 leading-relaxed">
                        Paste text on the left and run detection to inspect model confidence and stylometric forensics.
                      </p>
                    </div>

                    <div className="space-y-3 mt-6">
                      {[
                        { label: "AI", color: "#EF4444" },
                        { label: "Human", color: "#3B49DF" },
                      ].map(({ label, color }) => (
                        <div key={label} className="flex items-center gap-3">
                          <span className="w-16 text-xs font-semibold text-[#52637D] flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                            {label}
                          </span>
                          <div className="flex-1 bg-[#E2E8F0] h-2.5 rounded-full" />
                          <span className="w-10 text-right font-mono text-xs font-semibold text-[#52637D]">—</span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-[#E2E8F5] mt-6 pt-5 space-y-2.5">
                      {[
                        "Works best on texts over 80 words in English.",
                        "Longer texts are broken into fragments and scored individually.",
                        "Download a signed report once analysis completes.",
                      ].map((tip, i) => (
                        <div key={i} className="flex items-start gap-2.5 text-xs text-[#52637D] leading-relaxed">
                          <span className="w-4 h-4 rounded-full bg-[#3B49DF] text-white text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{tip}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  /* POPULATED RESULT */
                  <div className="space-y-4 animate-in fade-in zoom-in-95 duration-300">
                    {resultData.results.length === 1 ? (
                      <SingleResultCard
                        result={resultData.results[0]}
                        threshold={threshold}
                        onDownloadPDF={() =>
                          handleDownloadPDF(resultData.results[0], resultData.results[0].model_key || "v2")
                        }
                      />
                    ) : (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-bold text-[#52637D] uppercase tracking-wider">
                            Multi-Model Comparison ({resultData.results.length} models)
                          </div>
                        </div>
                        <div
                          className={`grid grid-cols-1 ${
                            resultData.results.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"
                          } gap-3`}
                        >
                          {resultData.results.map((r, idx) => (
                            <CompareCard
                              key={r.model_key || idx}
                              result={r}
                              modelLabel={r.model}
                              onDownloadPDF={() =>
                                handleDownloadPDF(r, r.model_key || `model_${idx + 1}`)
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* ── FULL WIDTH RESULT DETAILS ── */}
            {resultData && (
              <div ref={resultRef} className="space-y-8 pt-4 border-t border-[#C8D6EB]">

                {/* 1. HIGHLIGHTED TEXT ANALYSIS */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="font-display text-lg font-bold text-[#0B1E3B]">
                      Highlighted Text Analysis
                    </div>
                    {resultData.results.length > 1 && (
                      <div className="flex gap-2 flex-wrap">
                        {resultData.results.map((r) => (
                          <button
                            key={r.model_key}
                            onClick={() => setCompareActiveModel(r.model_key)}
                            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                              compareActiveModel === r.model_key
                                ? "bg-[#3B49DF] text-white shadow-xs"
                                : "bg-white border border-[#C8D6EB] text-[#52637D] hover:text-[#0B1E3B]"
                            }`}
                          >
                            View {r.model} Highlights
                          </button>
                        ))}
                      </div>
                    )}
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
                        <span key={label} className="flex items-center gap-1.5 text-[#374151]">
                          <span className="w-3.5 h-3.5 rounded border" style={{ backgroundColor: bg, borderColor: border }} />
                          {label}
                        </span>
                      ))}
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-[#3B49DF] bg-[#EEF2FF] px-2.5 py-1 rounded-md border border-[#C8D6EB] shadow-2xs">
                      Live Threshold: {threshold}%
                    </span>
                  </div>

                  {/* Highlighted spans */}
                  <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 leading-loose text-[15px] font-sans text-[#1F2937] shadow-xs select-text">
                    {activeDisplayResult?.all_segments?.map((seg: any, idx: number) => {
                      const prob = seg.ai_prob;
                      let bg = "#bbf7d0";
                      let border = "#86efac";
                      let label = `Human — AI probability: ${prob.toFixed(1)}%`;

                      if (seg.is_data) {
                        bg = "#e5e7eb"; border = "#d1d5db";
                        label = "Data / Table — Excluded from AI Analysis";
                      } else if (prob >= threshold) {
                        bg = "#fca5a5"; border = "#f87171";
                        label = `AI detected — AI probability: ${prob.toFixed(1)}%`;
                      } else if (prob >= threshold * 0.6) {
                        bg = "#fde68a"; border = "#fbbf24";
                        label = `Borderline — AI probability: ${prob.toFixed(1)}%`;
                      }

                      const isHovered = hoveredSegment?.idx === idx;

                      return (
                        <span
                          key={idx}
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
                            borderBottom: isHovered ? "2px solid #3B49DF" : `2px solid ${border}`,
                          }}
                          className={`px-1 py-0.5 rounded-xs mx-0.5 cursor-pointer transition-colors duration-150 ${
                            isHovered
                              ? "brightness-90 filter"
                              : "hover:brightness-95"
                          }`}
                        >
                          {seg.text}{" "}
                        </span>
                      );
                    })}
                  </div>

                  {/* Interactive Fragment Inspector Bar (Stable height, zero layout shift) */}
                  <div className="bg-[#FBFCFE] border border-[#C8D6EB] rounded-xl px-4 py-2.5 text-xs min-h-[44px] flex items-center justify-between shadow-2xs">
                    {hoveredSegment ? (
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono font-bold text-[11px] bg-[#EEF2FF] text-[#3B49DF] px-2 py-0.5 rounded">
                          Segment #{hoveredSegment.idx + 1}
                        </span>
                        {hoveredSegment.is_data ? (
                          <span className="font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded">
                            Data / Code Excluded
                          </span>
                        ) : hoveredSegment.prob >= threshold ? (
                          <span className="font-semibold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                            AI Score: {hoveredSegment.prob.toFixed(1)}% (Flagged &ge; {threshold}%)
                          </span>
                        ) : hoveredSegment.prob >= threshold * 0.6 ? (
                          <span className="font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                            Borderline: {hoveredSegment.prob.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            Human-Written: {hoveredSegment.prob.toFixed(1)}% AI
                          </span>
                        )}
                        <span className="text-[#52637D] truncate max-w-[360px] italic hidden md:inline">
                          &ldquo;{hoveredSegment.text}&rdquo;
                        </span>
                      </div>
                    ) : (
                      <div className="text-[11.5px] text-[#9CA3AF] flex items-center gap-1.5">
                        <Info size={13} className="text-[#3B49DF]/70 shrink-0" />
                        <span>Hover over any highlighted sentence to inspect its exact AI probability score and classification reason.</span>
                      </div>
                    )}
                    <span className="text-[11px] text-[#64748B] font-mono shrink-0 ml-2 hidden sm:inline">
                      Active Model: {activeDisplayResult?.model_key ? activeDisplayResult.model_key.toUpperCase() : "V2"}
                    </span>
                  </div>
                </div>

                {/* 2. STYLISTIC & LINGUISTIC INSIGHTS */}
                {resultData.linguistics && (
                  <div className="space-y-4">
                    <div>
                      <div className="font-display text-lg font-bold text-[#0B1E3B]">
                        Stylistic & Linguistic Insights (Explainable AI)
                      </div>
                      <p className="text-xs text-[#52637D] mt-0.5">
                        Empirical stylometric metrics compared against Human and Frontier AI benchmark baselines.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        {
                          label: "Sentence Length",
                          value: `${resultData.linguistics.wps}`,
                          unit: "w/s",
                          baseline: "Human ~17.9 · AI ~22.3",
                        },
                        {
                          label: "Readability (ARI)",
                          value: `Grade ${resultData.linguistics.ari}`,
                          unit: "",
                          baseline: "Human ~8.2 · AI ~11.4",
                        },
                        {
                          label: "Lexical Diversity",
                          value: `${resultData.linguistics.ttr}`,
                          unit: "TTR",
                          baseline: "Human ~0.72 · AI ~0.53",
                        },
                        {
                          label: "Formal Suffixes",
                          value: `${resultData.linguistics.formal_pct}%`,
                          unit: "",
                          baseline: "Human ~3.3% · AI ~4.2%",
                        },
                      ].map(({ label, value, unit, baseline }) => (
                        <div
                          key={label}
                          className="bg-white border border-[#C8D6EB] rounded-2xl p-4 text-center shadow-xs hover:border-[#3B49DF]/40 transition-colors"
                        >
                          <div className="text-[11px] font-bold text-[#52637D] uppercase tracking-wider">
                            {label}
                          </div>
                          <div className="font-display text-2xl font-black text-[#0B1E3B] my-1">
                            {value}{" "}
                            {unit && <span className="text-xs font-normal text-[#52637D]">{unit}</span>}
                          </div>
                          <div className="text-[11px] font-mono text-[#52637D]">{baseline}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. FRAGMENT EVOLUTION CHART */}
                {activeDisplayResult?.all_segments && activeDisplayResult.all_segments.length > 1 && (
                  <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs">
                    <div className="font-display text-base font-bold text-[#0B1E3B] mb-1">
                      Fragment Evolution Chart (
                      {activeDisplayResult.model_key
                        ? activeDisplayResult.model_key.toUpperCase()
                        : "Model"}
                      )
                    </div>
                    <p className="text-xs text-[#52637D] mb-4">
                      Sequential progression of AI confidence across document fragments.
                    </p>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={activeDisplayResult.all_segments.map((seg: any, i: number) => ({
                            name: `Chunk ${i + 1}`,
                            "AI Probability (%)": seg.ai_prob,
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F5" vertical={false} />
                          <XAxis dataKey="name" stroke="#52637D" fontSize={12} tickLine={false} />
                          <YAxis domain={[0, 100]} stroke="#52637D" fontSize={12} tickLine={false} />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: "#FFFFFF",
                              border: "1px solid #C8D6EB",
                              borderRadius: "10px",
                              fontSize: "12px",
                              boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="AI Probability (%)"
                            stroke="#3B49DF"
                            strokeWidth={2.5}
                            dot={{ fill: "#3B49DF", r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 2 — UPLOAD FILE
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === "file" && (
          <div
            role="tabpanel"
            id="panel-file"
            aria-labelledby="tab-file"
            className="space-y-6 max-w-4xl mx-auto"
          >
            {/* DROPZONE */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileUpload(e.dataTransfer.files); }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all cursor-pointer bg-white ${
                isDragging ? "border-[#3B49DF] bg-[#EEF2FF]/40" : "border-[#C8D6EB] hover:border-[#3B49DF] hover:bg-[#F8FAFC]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".csv,.pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)}
              />
              <UploadCloud size={48} className="mx-auto text-[#3B49DF] mb-3 stroke-[1.5]" />
              <h3 className="font-display text-base font-bold text-[#0B1E3B]">Drag & Drop files here</h3>
              <p className="text-xs text-[#52637D] mt-1">Supports .CSV, .PDF, .DOCX, and .TXT</p>
              <button
                type="button"
                className="mt-4 bg-white border border-[#C8D6EB] px-4 py-2 rounded-xl text-xs font-semibold text-[#0B1E3B] hover:border-[#3B49DF] hover:bg-[#EEF2FF] hover:text-[#3B49DF] transition-all shadow-2xs cursor-pointer"
              >
                Browse Files
              </button>
            </div>

            {/* EMPTY STATE HINT (when no files loaded) */}
            {loadedFiles.length === 0 && (
              <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="text-[11px] font-bold text-[#52637D] uppercase tracking-wider">
                  How batch analysis works
                </div>
                <div className="space-y-3">
                  {[
                    { icon: <UploadCloud size={15} className="text-[#3B49DF]" />, text: "Upload one or multiple documents at once. Each file is analyzed independently." },
                    { icon: <Cpu size={15} className="text-[#3B49DF]" />, text: "Analysis runs sequentially per file, showing real-time progress for each document." },
                    { icon: <Download size={15} className="text-[#3B49DF]" />, text: "Export all results as a single TXT or CSV report, or download individual signed PDF reports." },
                  ].map(({ icon, text }, i) => (
                    <div key={i} className="flex items-start gap-3 text-xs text-[#52637D] leading-relaxed">
                      <div className="w-7 h-7 rounded-lg bg-[#EEF2FF] flex items-center justify-center shrink-0">{icon}</div>
                      <span className="mt-1">{text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* LOADED FILES LIST */}
            {loadedFiles.length > 0 && (
              <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E8F5] pb-3">
                  <div className="text-xs font-semibold text-[#52637D]">
                    {loadedFiles.length} file(s) loaded — select which to analyze:
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-[#0B1E3B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedFileIndices.length === loadedFiles.length}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedFileIndices(loadedFiles.map((_, i) => i));
                        else setSelectedFileIndices([]);
                      }}
                      className="rounded accent-[#3B49DF]"
                    />
                    Select / Deselect all
                  </label>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {loadedFiles.map((f, idx) => {
                    const isChecked = selectedFileIndices.includes(idx);
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-3 p-2.5 bg-[#F8FAFC] border border-[#E2E8F5] rounded-xl text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedFileIndices([...selectedFileIndices, idx]);
                            else setSelectedFileIndices(selectedFileIndices.filter((i) => i !== idx));
                          }}
                          className="rounded accent-[#3B49DF] cursor-pointer"
                        />
                        <div className="flex-1 font-medium text-[#0B1E3B] truncate">
                          <strong>{f.filename}</strong> · {f.char_count.toLocaleString()} chars
                        </div>
                        <button
                          onClick={() => handleRemoveFile(idx)}
                          className="ml-auto p-1 rounded-lg hover:bg-red-50 hover:text-red-500 text-[#9AA7C0] transition-colors cursor-pointer"
                          title="Remove file"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* THRESHOLD + DETECT */}
                <div className="pt-2 border-t border-[#E2E8F5] space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-[#0B1E3B] mb-1">
                      <span>Decision Threshold (%)</span>
                      <span className="text-[#3B49DF] font-bold font-mono">{batchThreshold}%</span>
                    </div>
                    <input
                      type="range" min="1" max="99" value={batchThreshold}
                      onChange={(e) => setBatchThreshold(Number(e.target.value))}
                      className="w-full accent-[#3B49DF] cursor-pointer"
                    />
                  </div>

                  {/* Progress bar (visible during analysis) */}
                  {batchLoading && (
                    <div>
                      <div className="flex justify-between text-xs text-[#52637D] mb-1">
                        <span className="font-medium">Analyzing files...</span>
                        <span className="font-mono font-bold text-[#3B49DF]">{batchProgress}%</span>
                      </div>
                      <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#3B49DF] h-full rounded-full transition-all duration-500"
                          style={{ width: `${batchProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    onClick={handleBatchDetect}
                    disabled={batchLoading || selectedFileIndices.length === 0}
                    className="w-full bg-[#3B49DF] hover:bg-[#2F3AB2] disabled:bg-[#EEF2FF] disabled:text-[#9AA7C0] text-white font-semibold text-sm py-3 rounded-xl shadow-md shadow-[#3B49DF]/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {batchLoading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Analyzing ({batchProgress}%)...
                      </>
                    ) : (
                      `Detect (${selectedFileIndices.length} file${selectedFileIndices.length !== 1 ? "s" : ""} selected)`
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* BATCH RESULTS */}
            {batchResults.length > 0 && (
              <div className="space-y-6 pt-4 border-t border-[#C8D6EB]">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div className="font-display text-lg font-bold text-[#0B1E3B]">
                    File analysis results ({batchResults.length} reports)
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={exportBatchTXT}
                      className="bg-white border border-[#C8D6EB] px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-[#3B49DF] hover:text-[#3B49DF] text-[#0B1E3B] transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <Download size={13} /> Download TXT
                    </button>
                    <button
                      onClick={exportBatchCSV}
                      className="bg-white border border-[#C8D6EB] px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-[#3B49DF] hover:text-[#3B49DF] text-[#0B1E3B] transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <Download size={13} /> Download CSV
                    </button>
                    <button
                      onClick={handleClearBatch}
                      className="bg-white border border-red-200 px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-red-400 hover:text-red-500 text-[#9AA7C0] transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <Trash2 size={13} /> Clear all
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {batchResults.map((r, i) => {
                    const aiPct = r.ai_percentage || 0;
                    let color = "#16a34a", bg = "#f0fdf4", border = "#86efac", verdict = "No AI fragments detected";
                    if (aiPct > 30) { color = "#dc2626"; bg = "#fef2f2"; border = "#fca5a5"; verdict = "Majority AI content"; }
                    else if (aiPct > 0) { color = "#d97706"; bg = "#fffbeb"; border = "#fcd34d"; verdict = "Minimal AI content"; }

                    return (
                      <div key={i} className="bg-white border border-[#C8D6EB] rounded-2xl p-5 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                        <div style={{ backgroundColor: bg, borderColor: border }} className="border-2 rounded-2xl p-5 text-center">
                          <div className="text-xs font-bold text-[#6B7280] mb-1">{r.model}</div>
                          <div className="text-xs uppercase font-bold text-[#6B7280] tracking-wider mb-2">{verdict}</div>
                          <div style={{ color }} className="font-display text-4xl font-black">{aiPct.toFixed(0)}%</div>
                          <div style={{ color }} className="text-xs font-semibold mt-1">of the text is AI-generated</div>
                          <div className="text-[11px] text-[#6B7280] mt-2">
                            {r.high_ai_segments?.length || 0} out of {r.num_chunks} fragments exceeded {batchThreshold}%
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div className="font-bold text-sm text-[#0B1E3B] truncate">{r.source_filename}</div>
                          <div className="text-xs text-[#52637D]">
                            Human: <strong>{r.prob_human.toFixed(1)}%</strong> · AI: <strong>{r.prob_ai.toFixed(1)}%</strong>
                          </div>
                          <div className="pt-2">
                            <button
                              onClick={() => handleDownloadPDF(r, `Batch_${i + 1}`)}
                              className="bg-[#3B49DF] text-white hover:bg-[#2F3AB2] px-4 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                            >
                              <Download size={13} /> Download Signed PDF
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 3 — MODEL GUIDE
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === "guide" && (
          <div
            role="tabpanel"
            id="panel-guide"
            aria-labelledby="tab-guide"
            className="max-w-4xl mx-auto space-y-6"
          >
            <h3 className="font-display text-xl font-bold text-[#0B1E3B]">How to choose the right model?</h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* V1 CARD */}
              <div className="bg-white border border-[#C8D6EB] rounded-2xl p-5 shadow-xs space-y-3">
                <div className="inline-block bg-[#EEF2FF] text-[#3B49DF] font-bold text-xs px-3 py-1 rounded-full">
                  RoBERTa v1 (ChatGPT only)
                </div>
                <div className="text-xs font-semibold text-[#0E1A2B]">
                  Best for: Texts suspected to be generated by ChatGPT (versions 3.5 or 4).
                </div>
                <div className="text-[11.5px] text-[#52637D] space-y-2 leading-relaxed">
                  <div className="font-bold text-[#0E1A2B]">Strengths:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>99.91% in-domain accuracy on ChatGPT texts.</li>
                    <li>Specialized on OpenAI token distributions.</li>
                  </ul>
                  <div className="font-bold text-[#0E1A2B] pt-1">Limitations:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>Low cross-model generalization (25.96% on other LLMs).</li>
                  </ul>
                </div>
              </div>

              {/* V2 CARD */}
              <div className="bg-white border border-[#C8D6EB] rounded-2xl p-5 shadow-xs space-y-3">
                <div className="inline-block bg-[#EFFBF4] text-[#177A4C] font-bold text-xs px-3 py-1 rounded-full">
                  RoBERTa v2 (Multi-model) — Default
                </div>
                <div className="text-xs font-semibold text-[#0E1A2B]">
                  Best for: General internet text or when the AI source is unknown.
                </div>
                <div className="text-[11.5px] text-[#52637D] space-y-2 leading-relaxed">
                  <div className="font-bold text-[#0E1A2B]">Strengths:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>Trained on 5 AI families (Llama, Claude, Gemini, Mistral, GPT).</li>
                    <li>88.49% cross-model accuracy (+62.53% gain).</li>
                  </ul>
                  <div className="font-bold text-[#0E1A2B] pt-1">Limitations:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>Requires GPU/CPU neural network inference.</li>
                  </ul>
                </div>
              </div>

              {/* STYLOMETRIC RF CARD */}
              <div className="bg-white border border-[#C8D6EB] rounded-2xl p-5 shadow-xs space-y-3">
                <div className="inline-block bg-[#FFFBEB] text-[#B45309] font-bold text-xs px-3 py-1 rounded-full">
                  Stylometric Random Forest
                </div>
                <div className="text-xs font-semibold text-[#0E1A2B]">
                  Best for: Pure statistical and linguistic heuristic baseline analysis.
                </div>
                <div className="text-[11.5px] text-[#52637D] space-y-2 leading-relaxed">
                  <div className="font-bold text-[#0E1A2B]">Strengths:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>100% explainable based on 9 statistical metrics.</li>
                    <li>Ultra-fast classification without deep neural weights.</li>
                  </ul>
                  <div className="font-bold text-[#0E1A2B] pt-1">Limitations:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>86.57% baseline accuracy (sensitive to short texts).</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* BEST PRACTICES */}
            <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs space-y-3">
              <h4 className="font-display text-sm font-bold text-[#0B1E3B]">Best Practices: How to avoid false positives</h4>
              <ul className="text-xs text-[#52637D] space-y-2 list-disc pl-4 leading-relaxed">
                <li><strong>Analyze sufficient length:</strong> The models perform best on texts longer than 80 words. Very short sentences lack sufficient linguistic patterns.</li>
                <li><strong>Avoid pure lists or code:</strong> Formatted data, bulleted lists, and code confuse linguistic heuristics.</li>
                <li><strong>Understand the probabilities:</strong> The tool provides statistical confidence based on empirical weights. Review highlighted segments contextually.</li>
              </ul>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 4 — PERFORMANCE METRICS
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === "metrics" && (
          <div
            role="tabpanel"
            id="panel-metrics"
            aria-labelledby="tab-metrics"
            className="max-w-4xl mx-auto space-y-6"
          >
            <div>
              <h3 className="font-display text-xl font-bold text-[#0B1E3B]">Transparent Performance Metrics</h3>
              <p className="text-xs text-[#52637D] mt-1 leading-relaxed">
                Unlike commercial "black box" AI detectors that conceal exact accuracy numbers, TextScan is built upon peer-reviewable academic benchmarks.
              </p>
            </div>

            {/* GENERALIZATION TABLE */}
            <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs space-y-4">
              <h4 className="font-display text-sm font-bold text-[#0B1E3B]">Model Evolution & Generalization</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F5] text-[#52637D] font-semibold">
                    <tr>
                      <th className="p-3">Model</th>
                      <th className="p-3">In-domain Accuracy</th>
                      <th className="p-3">Cross-model Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F5] text-[#0B1E3B]">
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-semibold">RoBERTa v1 (ChatGPT only)</td>
                      <td className="p-3 font-mono">99.91%</td>
                      <td className="p-3 font-mono text-[#DC2626]">25.96%</td>
                    </tr>
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-semibold">RoBERTa v2 (Multi-model)</td>
                      <td className="p-3 font-mono">99.62%</td>
                      <td className="p-3 font-mono text-[#16A34A] font-bold">88.49% (+62.53%)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* F1-SCORE BAR CHART */}
            <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs space-y-4">
              <div>
                <h4 className="font-display text-sm font-bold text-[#0B1E3B]">
                  RoBERTa v2: F1-Score by AI Generator
                </h4>
                <p className="text-xs text-[#52637D] mt-0.5">
                  RAID benchmark — higher is better. Color indicates performance tier.
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={[
                      { name: "ChatGPT", f1: 99.20 },
                      { name: "Llama-chat", f1: 99.00 },
                      { name: "GPT-3", f1: 98.70 },
                      { name: "Mistral-chat", f1: 96.85 },
                      { name: "Cohere-chat", f1: 96.74 },
                      { name: "GPT-4", f1: 96.00 },
                      { name: "MPT-chat", f1: 93.38 },
                      { name: "Cohere", f1: 89.06 },
                      { name: "GPT-2", f1: 84.51 },
                      { name: "MPT", f1: 40.06 },
                      { name: "Mistral", f1: 38.28 },
                    ]}
                    margin={{ top: 0, right: 54, left: 60, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F5" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} stroke="#52637D" fontSize={11} tickLine={false} unit="%" />
                    <YAxis type="category" dataKey="name" stroke="#52637D" fontSize={11} tickLine={false} width={72} />
                    <RechartsTooltip
                      formatter={(value: number) => [`${value.toFixed(2)}%`, "F1-Score"]}
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #C8D6EB",
                        borderRadius: "10px",
                        fontSize: "12px",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                      }}
                    />
                    <Bar dataKey="f1" radius={[0, 4, 4, 0]}>
                      <LabelList
                        dataKey="f1"
                        position="right"
                        formatter={(val: any) => `${Number(val).toFixed(1)}%`}
                        style={{ fill: "#64748B", fontSize: 10, fontFamily: "monospace", fontWeight: 600 }}
                      />
                      {[99.20, 99.00, 98.70, 96.85, 96.74, 96.00, 93.38, 89.06, 84.51, 40.06, 38.28].map(
                        (val, idx) => (
                          <Cell
                            key={idx}
                            fill={val >= 90 ? "#10B981" : val >= 60 ? "#F59E0B" : "#EF4444"}
                          />
                        )
                      )}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center gap-5 text-[11px] text-[#52637D] pt-1">
                {[
                  { color: "#10B981", label: "F1 ≥ 90% (High)" },
                  { color: "#F59E0B", label: "F1 60–90% (Medium)" },
                  { color: "#EF4444", label: "F1 < 60% (Low)" },
                ].map(({ color, label }) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            {/* RAID TABLE */}
            <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs space-y-4">
              <h4 className="font-display text-sm font-bold text-[#0B1E3B]">RoBERTa v2: RAID Benchmark Validation</h4>
              <p className="text-xs text-[#52637D]">
                Externally validated across 11 AI generators on the standardized RAID benchmark.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F5] text-[#52637D] font-semibold">
                    <tr>
                      <th className="p-2.5">AI Generator</th>
                      <th className="p-2.5">Accuracy</th>
                      <th className="p-2.5">Precision</th>
                      <th className="p-2.5">Recall</th>
                      <th className="p-2.5">F1-Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F5] font-mono text-[#0E1A2B]">
                    {[
                      { name: "ChatGPT",      acc: "99.20%", prec: "98.62%", rec: "99.80%", f1: "99.20%" },
                      { name: "Llama-chat",   acc: "99.00%", prec: "98.61%", rec: "99.40%", f1: "99.00%" },
                      { name: "GPT-3",        acc: "98.70%", prec: "98.60%", rec: "98.80%", f1: "98.70%" },
                      { name: "Mistral-chat", acc: "96.90%", prec: "98.55%", rec: "95.20%", f1: "96.85%" },
                      { name: "Cohere-chat",  acc: "96.80%", prec: "98.55%", rec: "95.00%", f1: "96.74%" },
                      { name: "GPT-4",        acc: "96.10%", prec: "98.53%", rec: "93.60%", f1: "96.00%" },
                      { name: "MPT-chat",     acc: "93.70%", prec: "98.45%", rec: "88.80%", f1: "93.38%" },
                      { name: "Cohere",       acc: "90.00%", prec: "98.31%", rec: "81.40%", f1: "89.06%" },
                      { name: "GPT-2",        acc: "86.40%", prec: "98.15%", rec: "74.20%", f1: "84.51%" },
                      { name: "MPT",          acc: "42.00%", prec: "97.46%", rec: "25.20%", f1: "40.06%" },
                      { name: "Mistral",      acc: "39.80%", prec: "97.35%", rec: "23.80%", f1: "38.28%" },
                    ].map((row) => (
                      <tr key={row.name} className="hover:bg-slate-50 transition-colors">
                        <td className="p-2.5 font-sans font-semibold text-[#0B1E3B]">{row.name}</td>
                        <td className="p-2.5">{row.acc}</td>
                        <td className="p-2.5">{row.prec}</td>
                        <td className="p-2.5">{row.rec}</td>
                        <td className="p-2.5 font-bold text-[#3B49DF]">{row.f1}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* ── FOOTER ── */}
      <footer className="border-t border-[#C8D6EB] mt-16 py-6 text-center bg-white/50">
        <p className="text-xs text-[#9AA7C0] font-mono">
          TextScan · Neural (RoBERTa) & Stylometric Forensics · v2.0 · Academic Research Prototype
        </p>
        <p className="text-[11px] text-[#B8C5D6] mt-1">
          Text is processed locally in real-time · Never stored or used for training
        </p>
      </footer>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBCOMPONENT: SINGLE RESULT CARD
// ─────────────────────────────────────────────────────────────────────────────
function SingleResultCard({
  result,
  threshold,
  onDownloadPDF,
}: {
  result: DetectionResult;
  threshold: number;
  onDownloadPDF?: () => void;
}) {
  const probAi = result.prob_ai || 0;
  const probHuman = result.prob_human || 0;
  const isAi = probAi >= threshold;
  const numChunks = result.num_chunks || 1;
  const flagged = result.high_ai_segments?.length || 0;

  // Confidence determined by AI probability level
  let confidence = "Low Confidence";
  if (probAi >= 70) {
    confidence = "High Confidence";
  } else if (probAi >= 35) {
    confidence = "Moderate Confidence";
  } else {
    confidence = "Low Confidence";
  }

  const modelKey = result.model_key ? result.model_key.toUpperCase() : "V2";

  return (
    <div className="bg-white border border-[#C8D6EB] rounded-2xl p-6 shadow-xs flex flex-col gap-5">
      {/* Top: Model key + status chip */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block" />
          <span className="text-[10px] font-mono font-bold text-indigo-600 uppercase tracking-widest">
            {result.label || `RoBERTa ${modelKey}`}
          </span>
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
            isAi
              ? "bg-red-50 text-red-800 border-red-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          {isAi ? "AI-Generated" : "Human-Written"}
        </span>
      </div>

      {/* Primary metric — Large neutral number centered */}
      <div className="text-center py-2">
        <div className="font-display text-6xl font-black text-[#0F172A] tracking-tight leading-none tabular-nums">
          {probAi.toFixed(1)}<span className="text-3xl font-bold text-slate-400">%</span>
        </div>
        <div className="text-xs text-slate-500 font-medium mt-2 leading-tight">
          Probability of AI Origin &nbsp;·&nbsp; <span className="text-slate-400 font-semibold">{confidence}</span>
        </div>
      </div>

      {/* Progress bar with mono labels */}
      <div className="space-y-2">
        <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`absolute left-0 top-0 h-full rounded-full transition-all duration-700 ease-out ${
              isAi ? "bg-red-400" : "bg-emerald-400"
            }`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-xs font-mono text-slate-400">
          <span>AI <span className="text-slate-700 font-semibold">{probAi.toFixed(1)}%</span></span>
          <span>Human <span className="text-slate-700 font-semibold">{probHuman.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* Fragment overview note */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-[11.5px] text-slate-600 leading-relaxed flex items-center justify-between">
        <span>
          Analyzed across <strong>{numChunks}</strong> fragment{numChunks > 1 ? "s" : ""}.
          {flagged > 0 ? ` ${flagged} flagged &ge; ${threshold}% threshold.` : " No fragments exceeded threshold."}
        </span>
      </div>

      {/* Download PDF */}
      {onDownloadPDF && (
        <div className="pt-2 border-t border-[#E2E8F5]">
          <button
            onClick={onDownloadPDF}
            className="w-full bg-white hover:bg-[#EEF2FF] border border-[#C8D6EB] hover:border-[#3B49DF] text-[#0B1E3B] hover:text-[#3B49DF] text-xs font-semibold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
          >
            <Download size={14} /> Download Signed PDF Report
          </button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBCOMPONENT: COMPARE CARD (PREMIUM TYPOGRAPHIC SCORE CARD)
// ─────────────────────────────────────────────────────────────────────────────
function CompareCard({
  result,
  modelLabel,
  onDownloadPDF,
}: {
  result: DetectionResult;
  modelLabel: string;
  onDownloadPDF?: () => void;
}) {
  const probAi = result.prob_ai || 0;
  const probHuman = result.prob_human || 0;
  const isAi = probAi >= 50;

  // Confidence determined by AI probability level
  let confidence = "Low Confidence";
  if (probAi >= 70) {
    confidence = "High Confidence";
  } else if (probAi >= 35) {
    confidence = "Moderate Confidence";
  } else {
    confidence = "Low Confidence";
  }

  // Model key abbreviation for the top badge
  const modelKey = result.model_key ? result.model_key.toUpperCase() : "—";

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200 flex flex-col gap-4">

      {/* ── Row 1: Model key — centered ── */}
      <div className="flex items-center justify-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 inline-block" />
        <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">
          {modelKey}
        </span>
      </div>

      {/* ── Row 2: Primary metric — always AI probability, centered ── */}
      <div className="text-center py-0.5">
        <div className="font-display text-5xl font-black text-[#0F172A] tracking-tight leading-none tabular-nums">
          {probAi.toFixed(1)}<span className="text-3xl font-bold text-slate-400">%</span>
        </div>
        <div className="text-xs text-slate-500 font-medium mt-2 leading-tight">
          Probability of AI Origin &nbsp;·&nbsp; <span className="text-slate-400">{confidence}</span>
        </div>
      </div>

      {/* ── Row 3: Thin progress bar with end labels ── */}
      <div className="space-y-2">
        <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`absolute left-0 top-0 h-full rounded-full transition-all duration-700 ease-out ${isAi ? "bg-red-400" : "bg-emerald-400"}`}
            style={{ width: `${Math.max(0, Math.min(100, probAi))}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10.5px] font-mono text-slate-400">
          <span>AI <span className="text-slate-600 font-semibold">{probAi.toFixed(1)}%</span></span>
          <span>Human <span className="text-slate-600 font-semibold">{probHuman.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-slate-100" />

      {/* ── Row 4: Model name (secondary) + export link ── */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 font-normal truncate leading-tight" title={modelLabel}>
          {modelLabel}
        </span>
        {onDownloadPDF && (
          <button
            onClick={onDownloadPDF}
            className="flex items-center gap-1 text-[11px] font-medium text-indigo-500 hover:text-indigo-700 hover:underline cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Download size={12} />
            Export
          </button>
        )}
      </div>

    </div>
  );
}



