import React from "react";
import { X, Loader2 } from "lucide-react";
import type { LoadedFile } from "../../types";
import { ModelSelector } from "../common/ModelSelector";

interface FileQueueTableProps {
  loadedFiles: LoadedFile[];
  selectedFileIndices: number[];
  setSelectedFileIndices: (indices: number[]) => void;
  selectedModels: string[];
  setSelectedModels: (models: string[]) => void;
  batchThreshold: number;
  setBatchThreshold: (t: number) => void;
  batchLoading: boolean;
  batchProgress: number;
  onRemoveFile: (idx: number) => void;
  onBatchDetect: () => void;
}

export function FileQueueTable({
  loadedFiles,
  selectedFileIndices,
  setSelectedFileIndices,
  selectedModels,
  setSelectedModels,
  batchThreshold,
  setBatchThreshold,
  batchLoading,
  batchProgress,
  onRemoveFile,
  onBatchDetect,
}: FileQueueTableProps) {
  if (loadedFiles.length === 0) return null;

  const validFilesCount = loadedFiles.filter(
    (f) => f.text && f.text.trim().length > 0 && !f.error
  ).length;

  const isAllSelected =
    validFilesCount > 0 &&
    selectedFileIndices.length === validFilesCount;

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      const validIndices = loadedFiles
        .map((f, i) => (f.text && f.text.trim().length > 0 && !f.error ? i : -1))
        .filter((i) => i >= 0);
      setSelectedFileIndices(validIndices);
    } else {
      setSelectedFileIndices([]);
    }
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)]">
      {/* HEADER & SELECT ALL */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="text-xs font-semibold text-slate-600">
          {loadedFiles.length} file(s) loaded — select which to analyze:
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
          <input
            type="checkbox"
            checked={isAllSelected}
            onChange={(e) => toggleSelectAll(e.target.checked)}
            className="rounded accent-[#4F46E5]"
          />
          Select / Deselect all
        </label>
      </div>

      {/* FILE QUEUE LIST */}
      <div className="space-y-2 max-h-60 overflow-y-auto">
        {loadedFiles.map((f, idx) => {
          const isChecked = selectedFileIndices.includes(idx);
          const isEmpty =
            !f.text || !f.text.trim() || !f.char_count || f.char_count === 0 || !!f.error;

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
                className={`rounded accent-[#4F46E5] ${isEmpty ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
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

      {/* CONTROLS: MODEL SELECTOR, THRESHOLD & RUN BUTTON */}
      <div className="pt-2 border-t border-slate-100 space-y-4">
        <ModelSelector
          selectedModels={selectedModels}
          onChange={setSelectedModels}
          label="Active Analysis Models"
        />

        <div>
          <div className="flex justify-between text-xs font-semibold text-[#0F172A] mb-1">
            <span>Decision Threshold (%)</span>
            <span className="text-[#4F46E5] font-bold font-mono">{batchThreshold}%</span>
          </div>
          <input
            type="range"
            min="1"
            max="99"
            value={batchThreshold}
            onChange={(e) => setBatchThreshold(Number(e.target.value))}
            className="w-full accent-[#4F46E5] cursor-pointer"
          />
        </div>

        {/* Live Progress Bar during execution */}
        {batchLoading && (
          <div>
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <span className="font-medium">Analyzing files...</span>
              <span className="font-mono font-bold text-[#4F46E5]">{batchProgress}%</span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#4F46E5] h-full rounded-full transition-all duration-500"
                style={{ width: `${batchProgress}%` }}
              />
            </div>
          </div>
        )}

        <button
          onClick={onBatchDetect}
          disabled={batchLoading || selectedFileIndices.length === 0}
          className={`w-full font-display font-bold text-sm tracking-tight py-3 rounded-xl transition-all flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
            batchLoading
              ? "bg-[#4F46E5] text-white cursor-wait shadow-sm"
              : selectedFileIndices.length === 0
              ? "bg-slate-100 text-slate-400 cursor-not-allowed"
              : "bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-[0_1px_2px_rgba(79,70,229,0.2),0_4px_16px_rgba(79,70,229,0.3)] hover:shadow-[0_2px_4px_rgba(79,70,229,0.25),0_8px_24px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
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
  );
}
