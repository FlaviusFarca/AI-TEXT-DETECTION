import React, { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import type { BatchResult, DetectionResult } from "../../types";
import { FILE_UPLOAD_PAGE_SIZE } from "../../constants/config";

interface BatchResultsTableProps {
  batchResults: BatchResult[];
  batchThreshold: number;
  onExportTXT: () => void;
  onExportCSV: () => void;
  onClearBatch: () => void;
  onDownloadPDF: (resItem: DetectionResult | BatchResult, filename?: string) => void;
}

export function BatchResultsTable({
  batchResults,
  batchThreshold,
  onExportTXT,
  onExportCSV,
  onClearBatch,
  onDownloadPDF,
}: BatchResultsTableProps) {
  const [filter, setFilter] = useState<"all" | "ai" | "human">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = FILE_UPLOAD_PAGE_SIZE;

  if (batchResults.length === 0) return null;

  const filteredResults = batchResults.filter((r) => {
    const aiPct = r.ai_percentage || 0;
    if (filter === "ai") return aiPct > 30 || r.label === "AI-Generated";
    if (filter === "human") return aiPct <= 30 && r.label !== "AI-Generated";
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const paginatedResults = filteredResults.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <div className="space-y-6 pt-4 border-t border-slate-200/80">
      {/* HEADER & EXPORT ACTIONS */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="font-display text-lg font-bold text-[#0F172A]">
          File analysis results ({batchResults.length} reports)
        </div>
        <div className="flex gap-2">
          <button
            onClick={onExportTXT}
            className="bg-white border border-slate-200/90 px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-[#4F46E5] hover:text-[#4F46E5] text-[#0F172A] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Download size={13} /> Download TXT
          </button>
          <button
            onClick={onExportCSV}
            className="bg-white border border-slate-200/90 px-3.5 py-2 rounded-xl text-xs font-semibold hover:border-[#4F46E5] hover:text-[#4F46E5] text-[#0F172A] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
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

      {/* FILTER PILLS & PAGINATION */}
      <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
        <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/80 text-xs">
          <button
            onClick={() => {
              setFilter("all");
              setCurrentPage(1);
            }}
            className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
              filter === "all" ? "bg-white text-[#4F46E5] shadow-2xs" : "text-slate-500 hover:text-[#0F172A]"
            }`}
          >
            All ({batchResults.length})
          </button>
          <button
            onClick={() => {
              setFilter("ai");
              setCurrentPage(1);
            }}
            className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
              filter === "ai" ? "bg-white text-red-700 shadow-2xs" : "text-slate-500 hover:text-red-700"
            }`}
          >
            AI Flagged (
            {
              batchResults.filter(
                (r) => (r.ai_percentage || 0) > 30 || r.label === "AI-Generated"
              ).length
            }
            )
          </button>
          <button
            onClick={() => {
              setFilter("human");
              setCurrentPage(1);
            }}
            className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
              filter === "human" ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-500 hover:text-emerald-700"
            }`}
          >
            Human-Written (
            {
              batchResults.filter(
                (r) => (r.ai_percentage || 0) <= 30 && r.label !== "AI-Generated"
              ).length
            }
            )
          </button>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>
              Page {currentPage} of {totalPages}
            </span>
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

      {/* RESULTS CARDS */}
      <div className="space-y-4">
        {paginatedResults.map((r, i) => {
          const globalIndex = (currentPage - 1) * pageSize + i + 1;
          const aiPct = r.ai_percentage || 0;
          let color = "#059669";
          let bg = "#ECFDF5";
          let border = "#A7F3D0";
          let verdict = "No AI fragments detected";
          let leftBorder = "border-l-4 border-l-emerald-500";

          if (r.label === "Mixed Origin" || (aiPct > 0 && aiPct <= 30)) {
            color = "#D97706";
            bg = "#FFFBEB";
            border = "#FDE68A";
            verdict = "Mixed / Partial AI content";
            leftBorder = "border-l-4 border-l-amber-500";
          } else if (aiPct > 30 || r.label === "AI-Generated") {
            color = "#DC2626";
            bg = "#FEF2F2";
            border = "#FECACA";
            verdict = "Majority AI content";
            leftBorder = "border-l-4 border-l-red-500";
          }

          return (
            <div
              key={i}
              className={`bg-white border border-slate-200/90 ${leftBorder} rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-center shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)]`}
            >
              <div style={{ backgroundColor: bg, borderColor: border }} className="border rounded-xl p-5 text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">{r.model}</div>
                <div className="text-xs uppercase font-bold text-slate-500 tracking-wider mb-2">{verdict}</div>
                <div style={{ color }} className="font-display text-4xl font-black">
                  {aiPct.toFixed(0)}%
                </div>
                <div style={{ color }} className="text-xs font-semibold mt-1">
                  of the text is AI-generated
                </div>
                <div className="text-[11px] text-slate-500 mt-2">
                  {r.high_ai_segments?.length || 0} out of {r.num_chunks} fragments exceeded {batchThreshold}%
                </div>
              </div>

              <div className="space-y-3">
                <div className="font-bold text-sm text-[#0F172A] truncate">{r.source_filename}</div>
                <div className="text-xs text-slate-600">
                  Human: <strong>{r.prob_human.toFixed(1)}%</strong> · AI:{" "}
                  <strong>{r.prob_ai.toFixed(1)}%</strong>
                </div>
                <div className="pt-2">
                  <button
                    onClick={() => onDownloadPDF(r, `Batch_${globalIndex}`)}
                    className="bg-[#4F46E5] text-white hover:bg-[#4338CA] px-4 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-[0_1px_2px_rgba(79,70,229,0.2),0_4px_12px_rgba(79,70,229,0.25)] hover:shadow-[0_2px_4px_rgba(79,70,229,0.25),0_6px_16px_rgba(79,70,229,0.3)]"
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
  );
}
