import React, { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

interface FileDropzoneProps {
  onFileUpload: (files: FileList | null) => void;
  showSpecs?: boolean;
  selectedModels: string[];
  batchThreshold: number;
}

export function FileDropzone({
  onFileUpload,
  showSpecs = true,
  selectedModels,
  batchThreshold,
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-6">
      {/* DROPZONE CANVAS */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          onFileUpload(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer ${
          isDragging
            ? "border-[#4F46E5] bg-indigo-50/50 scale-[1.005]"
            : "border-slate-200/80 bg-white hover:border-[#4F46E5] hover:bg-slate-50/60 shadow-sm"
        }`}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          id="file-upload-input"
          aria-label="Upload documents for batch evaluation"
          type="file"
          multiple
          accept=".csv,.pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => {
            onFileUpload(e.target.files);
            e.target.value = "";
          }}
        />
        <UploadCloud size={44} className="mx-auto text-[#4F46E5] mb-3 stroke-[1.5]" />
        <h3 className="font-display text-base font-bold text-[#0F172A]">Drag &amp; Drop files here</h3>
        <p className="text-xs text-slate-500 mt-1 font-medium">Supports .CSV, .PDF, .DOCX, .TXT, and .MD (up to 25 MB)</p>
        <button
          type="button"
          className="mt-4 bg-white border border-slate-200/90 px-4 py-2 rounded-xl text-xs font-semibold text-[#0F172A] hover:border-[#4F46E5] hover:bg-indigo-50/50 hover:text-[#4F46E5] transition-all cursor-pointer active:scale-[0.98] shadow-2xs"
        >
          Browse Files
        </button>
      </div>

      {/* UTILITARIAN PROCESSING SPECIFICATIONS */}
      {showSpecs && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_16px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase text-[#64748B]">
              Batch Ingestion &amp; Processing Parameters
            </span>
            <span className="text-[11px] font-mono text-[#64748B]">Capacity: up to 20 documents</span>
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
                  <span className="font-mono text-[#4F46E5] font-semibold">
                    {selectedModels
                      .map((m) => (m === "v2" ? "RoBERTa v2" : m === "v1" ? "RoBERTa v1" : "Stylometric RF"))
                      .join(" + ")}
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
    </div>
  );
}
