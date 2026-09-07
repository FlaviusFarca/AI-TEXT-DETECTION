import React from "react";
import type { LoadedFile, BatchResult, DetectionResult } from "../../types";
import { FileDropzone } from "./FileDropzone";
import { FileQueueTable } from "./FileQueueTable";
import { BatchResultsTable } from "./BatchResultsTable";

export interface FileUploadTabProps {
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
  return (
    <div
      role="tabpanel"
      id="panel-file"
      aria-labelledby="tab-file"
      className="max-w-4xl mx-auto space-y-6"
    >
      {/* 1. DROPZONE & SPECIFICATIONS */}
      <FileDropzone
        onFileUpload={onFileUpload}
        showSpecs={loadedFiles.length === 0}
        selectedModels={selectedModels}
        batchThreshold={batchThreshold}
      />

      {/* 2. FILE QUEUE & EXECUTION CONTROLS */}
      <FileQueueTable
        loadedFiles={loadedFiles}
        selectedFileIndices={selectedFileIndices}
        setSelectedFileIndices={setSelectedFileIndices}
        selectedModels={selectedModels}
        setSelectedModels={setSelectedModels}
        batchThreshold={batchThreshold}
        setBatchThreshold={setBatchThreshold}
        batchLoading={batchLoading}
        batchProgress={batchProgress}
        onRemoveFile={onRemoveFile}
        onBatchDetect={onBatchDetect}
      />

      {/* 3. BATCH EVALUATION RESULTS & EXPORTS */}
      <BatchResultsTable
        batchResults={batchResults}
        batchThreshold={batchThreshold}
        onExportTXT={onExportTXT}
        onExportCSV={onExportCSV}
        onClearBatch={onClearBatch}
        onDownloadPDF={onDownloadPDF}
      />
    </div>
  );
}

