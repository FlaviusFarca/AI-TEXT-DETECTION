"use client";

import { useState, useCallback } from "react";
import { LoadedFile, BatchResult, DetectionResult, ParsedFileDto, ParseFilesResponse } from "../types";
import { apiClient, extractErrorMessage } from "../services/api";
import { PERCENT_TO_RATIO } from "../constants/config";
import { useQuota } from "../context/QuotaContext";

interface UseBatchDetectionProps {
  selectedModels: string[];
  onShowToast?: (msg: string, type: "success" | "error" | "info") => void;
}

export function useBatchDetection({ selectedModels, onShowToast }: UseBatchDetectionProps) {
  const { refreshQuota } = useQuota();
  const [loadedFiles, setLoadedFiles] = useState<LoadedFile[]>([]);
  const [selectedFileIndices, setSelectedFileIndices] = useState<number[]>([]);
  const [batchThreshold, setBatchThreshold] = useState<number>(50);
  const [batchLoading, setBatchLoading] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<number>(0);
  const [batchResults, setBatchResults] = useState<BatchResult[]>([]);

  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    const formData = new FormData();
    fileArray.forEach((file) => formData.append("files", file));

    onShowToast?.(`Parsing ${fileArray.length} uploaded files...`, "info");
    try {
      const res = await apiClient.post<ParseFilesResponse>("/api/parse-files", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const parsed = res.data.files || [];
      const newFiles: LoadedFile[] = parsed.map((p: ParsedFileDto) => ({
        filename: p.filename,
        text: p.text || "",
        char_count: p.char_count || 0,
        is_csv: p.is_csv,
        csv_cols: p.csv_cols,
        error: p.error,
      }));

      setLoadedFiles((prevLoaded) => {
        const baseIndex = prevLoaded.length;
        const validIndices = newFiles
          .map((f, i) => (!f.error && f.text.trim() ? baseIndex + i : -1))
          .filter((i) => i >= 0);
        setSelectedFileIndices((prevIndices) => [...prevIndices, ...validIndices]);
        return [...prevLoaded, ...newFiles];
      });
      onShowToast?.(`Successfully imported ${newFiles.length} files.`, "success");
    } catch (err) {
      onShowToast?.(extractErrorMessage(err), "error");
    }
  }, [onShowToast]);

  const handleRemoveFile = useCallback((index: number) => {
    setLoadedFiles((prev) => prev.filter((_, i) => i !== index));
    setSelectedFileIndices((prev) =>
      prev.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))
    );
  }, []);

  const handleBatchDetect = useCallback(async () => {
    const toRun = selectedFileIndices.map((i) => loadedFiles[i]).filter(Boolean);
    if (toRun.length === 0) {
      onShowToast?.("Select at least one valid file for batch analysis.", "error");
      return;
    }
    const models = selectedModels.length > 0 ? selectedModels : ["v2"];

    setBatchLoading(true);
    setBatchProgress(20);

    try {
      const items = toRun.map((f) => ({ filename: f.filename, text: f.text }));
      setBatchProgress(50);
      const res = await apiClient.post("/api/batch-detect", {
        items,
        models,
        threshold: batchThreshold / PERCENT_TO_RATIO,
      });

      const results: BatchResult[] = res.data.results || [];
      setBatchResults(results);
      setBatchProgress(100);
      refreshQuota();
      onShowToast?.(`Batch analysis complete: ${results.length} evaluations generated.`, "success");
    } catch (err) {
      setBatchProgress(0);
      onShowToast?.(extractErrorMessage(err), "error");
    } finally {
      setBatchLoading(false);
    }
  }, [selectedFileIndices, loadedFiles, selectedModels, batchThreshold, onShowToast, refreshQuota]);

  const handleClearBatch = useCallback(() => {
    setLoadedFiles([]);
    setSelectedFileIndices([]);
    setBatchResults([]);
    setBatchProgress(0);
  }, []);

  const exportBatchTXT = useCallback(() => {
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
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }, [batchResults, batchThreshold]);

  const exportBatchCSV = useCallback(() => {
    if (batchResults.length === 0) return;
    let url: string | null = null;
    try {
      const sanitizeCsvCell = (val: string): string => {
        let str = (val || "").replace(/"/g, '""');
        if (/^[=+\-@\t\r]/.test(str)) {
          str = "'" + str;
        }
        return str;
      };

      let csv = "Filename,AI_Probability,Human_Probability,Verdict,Model,Chunks_Analyzed\n";
      batchResults.forEach((r) => {
        const safeFname = sanitizeCsvCell(r.source_filename || "");
        const safeVerdict = sanitizeCsvCell(r.label || "");
        const safeModel = sanitizeCsvCell(r.model || "");
        csv += `"${safeFname}",${r.prob_ai.toFixed(2)},${r.prob_human.toFixed(2)},"${safeVerdict}","${safeModel}",${r.num_chunks}\n`;
      });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `TextScan_BatchReport_${Date.now()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }, [batchResults]);

  const handleDownloadPDF = useCallback(async (resItem: DetectionResult | BatchResult, filename?: string) => {
    try {
      const response = await apiClient.post(
        "/api/generate-pdf",
        {
          result: resItem,
          filename: filename || resItem.source_filename || "Batch_Item_Report",
        },
        { responseType: "blob" }
      );

      const blob = new Blob([response.data], { type: "application/pdf" });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `TextScan_BatchItem_${resItem.model_key || "v2"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
      onShowToast?.("PDF report downloaded.", "success");
    } catch (err) {
      onShowToast?.(extractErrorMessage(err), "error");
    }
  }, [onShowToast]);

  return {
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
    handleDownloadPDF,
  };
}
