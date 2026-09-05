import React, { useRef, useState } from "react";
import { UploadCloud, Cpu, Download, X, Loader2, Trash2 } from "lucide-react";
import type { LoadedFile, BatchResult, DetectionResult } from "../../types";

interface FileUploadTabProps {
  loadedFiles: LoadedFile[];
  selectedFileIndices: number[];
  setSelectedFileIndices: (indices: number[]) => void;
  selectedModels: string[];
  setSelectedModels: (models: string[]) => void;
  batchThreshold: number;
  setBatchThreshold: (t: number) => void;
  batchLoading: boolean;
  batchProgress: number;
  batchResults: BatchResult[];
  onFileUpload: (files: FileList | null) => void;
  onRemoveFile: (idx: number) => void;
  onBatchDetect: () => void;
  onClearBatch: () => void;
  onExportTXT: () => void;
  onExportCSV: () => void;
  onDownloadPDF: (resItem: DetectionResult | BatchResult, filename?: string) => void;
}

export function FileUploadTab({
  loadedFiles,
  selectedFileIndices,
  setSelectedFileIndices,
  selectedModels,
  setSelectedModels,
  batchThreshold,
  setBatchThreshold,
  batchLoading,
  batchProgress,
  batchResults,
  onFileUpload,
  onRemoveFile,
  onBatchDetect,
  onClearBatch,
  onExportTXT,
  onExportCSV,
  onDownloadPDF,
}: FileUploadTabProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [filter, setFilter] = useState<"all" | "ai" | "human">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredResults = batchResults.filter((r) => {
    const aiPct = r.ai_percentage || 0;
    if (filter === "ai") return aiPct > 30 || r.label === "AI-Generated";
    if (filter === "human") return aiPct <= 30 && r.label !== "AI-Generated";
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const paginatedResults = filteredResults.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div
      role="tabpanel"
      id="panel-file"
      aria-labelledby="tab-file"
      className="max-w-4xl mx-auto space-y-6"
    >
      {/* DROPZONE */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          onFileUpload(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer ${
          isDragging
            ? "border-[#2563EB] bg-[#EFF6FF] scale-[1.005]"
            : "border-slate-200/80 bg-white hover:border-[#2563EB] hover:bg-slate-50/60 shadow-sm"
        }`}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".csv,.pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => {
            onFileUpload(e.target.files);
            e.target.value = "";
          }}
        />
        <UploadCloud size={44} className="mx-auto text-[#2563EB] mb-3 stroke-[1.5]" />
        <h3 className="font-display text-base font-bold text-[#0F172A]">Drag &amp; Drop files here</h3>
        <p className="text-xs text-[#475569] mt-1 font-medium">Supports .CSV, .PDF, .DOCX, .TXT, and .MD (up to 25 MB)</p>
        <button
          type="button"
          className="mt-4 bg-white border border-slate-200/80 px-4 py-2 rounded-xl text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-all cursor-pointer active:scale-[0.98] shadow-2xs"
        >
          Browse Files
        </button>
      </div>

      {/* UTILITARIAN PROCESSING SPECIFICATIONS (when no files loaded) */}
      {loadedFiles.length === 0 && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase text-[#64748B]">
              Batch Ingestion &amp; Processing Parameters
            </span>
            <span className="text-[11px] font-mono text-[#64748B]">
              Capacity: up to 50 documents
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Ingestion Specs */}
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2">
              <div className="text-xs font-bold text-[#0F172A]">Document Extraction Support</div>
              <div className="space-y-1.5 text-xs text-[#475569]">
                <div className="flex justify-between">
                  <span>Supported Extensions</span>
                  <span className="font-mono text-[#0F172A] font-semibold">.PDF, .DOCX, .TXT, .MD, .CSV</span>
                </div>
                <div className="flex justify-between">
                  <span>File Size Ceiling</span>
                  <span className="font-mono text-[#0F172A] font-semibold">25 MB per document</span>
                </div>
                <div className="flex justify-between">
                  <span>Extraction Architecture</span>
                  <span className="font-mono text-[#0F172A] font-semibold">UTF-8 Normalized &amp; Tabular</span>
                </div>
              </div>
            </div>

            {/* Pipeline Configuration */}
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2">
              <div className="text-xs font-bold text-[#0F172A]">Active Processing Configuration</div>
              <div className="space-y-1.5 text-xs text-[#475569]">
                <div className="flex justify-between">
                  <span>Forensic Engine</span>
                  <span className="font-mono text-[#2563EB] font-semibold">
                    {selectedModels.map((m) => (m === "v2" ? "RoBERTa v2" : m === "v1" ? "RoBERTa v1" : "Stylometric RF")).join(" + ")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Batch Threshold</span>
                  <span className="font-mono text-[#0F172A] font-semibold">{batchThreshold}% decision boundary</span>
                </div>
                <div className="flex justify-between">
                  <span>Audit Export Artifacts</span>
                  <span className="font-mono text-[#0F172A] font-semibold">Signed PDF &amp; Consolidated CSV</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOADED FILES LIST */}
      {loadedFiles.length > 0 && (
        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="text-xs font-semibold text-[#475569]">
              {loadedFiles.length} file(s) loaded — select which to analyze:
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={
                  loadedFiles.filter((f) => f.text && f.text.trim().length > 0 && !f.error).length > 0 &&
                  selectedFileIndices.length === loadedFiles.filter((f) => f.text && f.text.trim().length > 0 && !f.error).length
                }
                onChange={(e) => {
                  if (e.target.checked) {
                    const validIndices = loadedFiles
                      .map((f, i) => (f.text && f.text.trim().length > 0 && !f.error ? i : -1))
                      .filter((i) => i >= 0);
                    setSelectedFileIndices(validIndices);
                  } else {
                    setSelectedFileIndices([]);
                  }
                }}
                className="rounded accent-[#2563EB]"
              />
              Select / Deselect all
            </label>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {loadedFiles.map((f, idx) => {
              const isChecked = selectedFileIndices.includes(idx);
              const isEmpty = !f.text || !f.text.trim() || !f.char_count || f.char_count === 0 || !!f.error;
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-3 p-2.5 rounded-xl text-xs border ${
                    f.error
                      ? "bg-rose-50/60 border-rose-200"
                      : isEmpty
                      ? "bg-amber-50/60 border-amber-200"
                      : "bg-[#F8FAFC] border-slate-200/70"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked && !isEmpty}
                    disabled={isEmpty}
                    onChange={(e) => {
                      if (isEmpty) return;
                      if (e.target.checked) setSelectedFileIndices([...selectedFileIndices, idx]);
                      else setSelectedFileIndices(selectedFileIndices.filter((i) => i !== idx));
                    }}
                    className={`rounded accent-[#2563EB] ${isEmpty ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                  />
                  <div className="flex-1 font-medium text-[#0F172A] truncate flex items-center gap-2 flex-wrap">
                    <strong className="truncate max-w-[200px]">{f.filename}</strong>
                    {f.error ? (
                      <span className="text-[10.5px] font-semibold text-rose-800 bg-rose-100 px-2 py-0.5 rounded border border-rose-300">
                        {f.error}
                      </span>
                    ) : isEmpty ? (
                      <span className="text-[10.5px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                        No selectable text (Scanned / Empty)
                      </span>
                    ) : (
                      <span className="text-slate-500 font-normal">
                        · {(f.char_count || 0).toLocaleString()} chars
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => onRemoveFile(idx)}
                    className="ml-auto p-1 rounded-lg hover:bg-rose-50 hover:text-rose-600 text-slate-400 transition-colors cursor-pointer"
                    title="Remove file"
                  >
                    <X size={13} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* THRESHOLD + DETECT */}
          <div className="pt-2 border-t border-slate-100 space-y-4">
            {/* Active Model Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase text-[#64748B]">
                  Active Analysis Models ({selectedModels.length} selected)
                </span>
                {selectedModels.length > 1 && (
                  <span className="font-mono text-[10px] font-semibold text-[#2563EB] bg-[#EFF6FF] border border-[#2563EB]/20 px-2 py-0.5 rounded-md">
                    Multi-Model Comparison
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { key: "v2", name: "RoBERTa v2", sub: "5 AI models (Default)", logo: "/brand/model_v2.png" },
                  { key: "v1", name: "RoBERTa v1", sub: "ChatGPT only", logo: "/brand/model_v1.png" },
                  { key: "rf", name: "Stylometric RF", sub: "Statistical baseline", logo: "/brand/model_rf.png" },
                ].map(({ key, name, sub, logo }) => {
                  const isChecked = selectedModels.includes(key);
                  return (
                    <label
                      key={key}
                      className={`group flex items-center gap-2 p-2 rounded-xl border transition-all cursor-pointer select-none ${
                        isChecked
                          ? "bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#2563EB]/20"
                          : "bg-white border-slate-200/80 hover:border-[#2563EB]/40 hover:bg-slate-50/60"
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
                            }
                          }
                        }}
                        className="rounded accent-[#2563EB] cursor-pointer"
                      />
                      <div className="w-8 h-8 rounded-lg border border-slate-200/80 bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                        <img src={logo} alt={name} className="w-full h-full object-contain grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 transition-all" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] truncate">{name}</div>
                        <div className="text-[10px] text-[#475569] truncate">{sub}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-[#0F172A] mb-1">
                <span>Decision Threshold (%)</span>
                <span className="text-[#2563EB] font-bold font-mono">{batchThreshold}%</span>
              </div>
              <input
                type="range" min="1" max="99" value={batchThreshold}
                onChange={(e) => setBatchThreshold(Number(e.target.value))}
                className="w-full accent-[#2563EB] cursor-pointer"
              />
            </div>

            {/* Progress bar (visible during analysis) */}
            {batchLoading && (
              <div>
                <div className="flex justify-between text-xs text-[#475569] mb-1">
                  <span className="font-medium">Analyzing files...</span>
                  <span className="font-mono font-bold text-[#2563EB]">{batchProgress}%</span>
                </div>
                <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#2563EB] h-full rounded-full transition-all duration-500"
                    style={{ width: `${batchProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              onClick={onBatchDetect}
              disabled={batchLoading || selectedFileIndices.length === 0}
              className={`w-full font-display font-bold text-sm tracking-tight py-3 rounded-xl transition-all flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                batchLoading
                  ? "bg-[#2563EB] text-white cursor-wait shadow-sm"
                  : selectedFileIndices.length === 0
                  ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                  : "bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-[0_4px_14px_rgba(37,99,235,0.35)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.45)] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
              }`}
            >
              {batchLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin text-white" />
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
        <div className="space-y-6 pt-4 border-t border-slate-200/80">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="font-display text-lg font-bold text-[#0F172A]">
              File analysis results ({batchResults.length} reports)
            </div>
            <div className="flex gap-2">
              <button
                onClick={onExportTXT}
                className="bg-white border border-slate-200/80 px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-[#2563EB] hover:text-[#2563EB] text-[#0F172A] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Download size={13} /> Download TXT
              </button>
              <button
                onClick={onExportCSV}
                className="bg-white border border-slate-200/80 px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-[#2563EB] hover:text-[#2563EB] text-[#0F172A] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Download size={13} /> Download CSV
              </button>
              <button
                onClick={onClearBatch}
                className="bg-white border border-rose-200 px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-rose-400 hover:text-rose-600 text-slate-400 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Trash2 size={13} /> Clear all
              </button>
            </div>
          </div>

          {/* Filter pills & counts */}
          <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
            <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/80 text-xs">
              <button
                onClick={() => { setFilter("all"); setCurrentPage(1); }}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  filter === "all" ? "bg-white text-[#2563EB] shadow-2xs" : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                All ({batchResults.length})
              </button>
              <button
                onClick={() => { setFilter("ai"); setCurrentPage(1); }}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  filter === "ai" ? "bg-white text-red-700 shadow-2xs" : "text-[#64748B] hover:text-red-700"
                }`}
              >
                AI Flagged ({batchResults.filter((r) => (r.ai_percentage || 0) > 30 || r.label === "AI-Generated").length})
              </button>
              <button
                onClick={() => { setFilter("human"); setCurrentPage(1); }}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  filter === "human" ? "bg-white text-emerald-700 shadow-2xs" : "text-[#64748B] hover:text-emerald-700"
                }`}
              >
                Human-Written ({batchResults.filter((r) => (r.ai_percentage || 0) <= 30 && r.label !== "AI-Generated").length})
              </button>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
                <span>Page {currentPage} of {totalPages}</span>
                <div className="flex gap-1">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200/80 bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer shadow-2xs"
                  >
                    Prev
                  </button>
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200/80 bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer shadow-2xs"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {paginatedResults.map((r, i) => {
              const aiPct = r.ai_percentage || 0;
              let color = "#059669", bg = "#ECFDF5", border = "#A7F3D0", verdict = "No AI fragments detected";
              let leftBorder = "border-l-[3px] border-l-emerald-500";
              if (r.label === "Mixed Origin" || (aiPct > 0 && aiPct <= 30)) {
                color = "#D97706"; bg = "#FFFBEB"; border = "#FDE68A"; verdict = "Mixed / Partial AI content";
                leftBorder = "border-l-[3px] border-l-amber-500";
              } else if (aiPct > 30 || r.label === "AI-Generated") {
                color = "#DC2626"; bg = "#FEF2F2"; border = "#FECACA"; verdict = "Majority AI content";
                leftBorder = "border-l-[3px] border-l-red-500";
              }

              return (
                <div key={i} className={`bg-white border border-slate-200/80 ${leftBorder} rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-center shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]`}>
                  <div style={{ backgroundColor: bg, borderColor: border }} className="border rounded-xl p-5 text-center">
                    <div className="text-xs font-bold text-[#64748B] mb-1">{r.model}</div>
                    <div className="text-xs uppercase font-bold text-[#64748B] tracking-wider mb-2">{verdict}</div>
                    <div style={{ color }} className="font-display text-4xl font-black">{aiPct.toFixed(0)}%</div>
                    <div style={{ color }} className="text-xs font-semibold mt-1">of the text is AI-generated</div>
                    <div className="text-[11px] text-[#64748B] mt-2">
                      {r.high_ai_segments?.length || 0} out of {r.num_chunks} fragments exceeded {batchThreshold}%
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="font-bold text-sm text-[#0F172A] truncate">{r.source_filename}</div>
                    <div className="text-xs text-[#475569]">
                      Human: <strong>{r.prob_human.toFixed(1)}%</strong> · AI: <strong>{r.prob_ai.toFixed(1)}%</strong>
                    </div>
                    <div className="pt-2">
                      <button
                        onClick={() => onDownloadPDF(r, `Batch_${i + 1}`)}
                        className="bg-[#2563EB] text-white hover:bg-[#1D4ED8] px-4 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-[0_4px_14px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.4)]"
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
  );
}
