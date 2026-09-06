"use client";

import { useState, useCallback, useMemo } from "react";
import { DetectionResult, DetectionResponse, LinguisticsData, HistoryEntry } from "../types";
import { apiClient, extractErrorMessage } from "../services/api";

interface UseDetectionProps {
  onScanComplete?: (text: string, response: DetectionResponse) => void;
  onShowToast?: (msg: string, type: "success" | "error" | "info") => void;
}

export function useDetection({ onScanComplete, onShowToast }: UseDetectionProps = {}) {
  const [text, setText] = useState<string>("");
  const [selectedModels, setSelectedModels] = useState<string[]>(["v2"]);
  const [threshold, setThreshold] = useState<number>(50);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [results, setResults] = useState<DetectionResult[]>([]);
  const [mode, setMode] = useState<"single" | "compare">("single");
  const [linguistics, setLinguistics] = useState<LinguisticsData | undefined>(undefined);
  const [activeInspectorTab, setActiveInspectorTab] = useState<"overview" | "sentences" | "linguistics" | "progression">("overview");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [sha256Hash, setSha256Hash] = useState<string>("");
  const [hoveredSegment, setHoveredSegment] = useState<{
    text: string;
    prob: number;
    is_data: boolean;
    idx: number;
  } | null>(null);

  const { wordsCount, charsCount, readTime, tokensCount, numChunks } = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const read = Math.max(1, Math.ceil(words / 200));
    const tokens = Math.ceil(words * 1.3);
    const chunks = Math.max(1, Math.ceil(tokens / 126));
    return { wordsCount: words, charsCount: chars, readTime: read, tokensCount: tokens, numChunks: chunks };
  }, [text]);

  const handleClear = useCallback(() => {
    setText("");
    setResults([]);
    setError(null);
    setLinguistics(undefined);
    setSha256Hash("");
  }, []);

  const handleDetect = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Please input some text to analyze.");
      onShowToast?.("Please input text to analyze.", "error");
      return;
    }
    if (trimmed.length > 150000) {
      setError("Text exceeds maximum supported limit of 150,000 characters.");
      onShowToast?.("Payload too large (max 150,000 chars).", "error");
      return;
    }

    setLoading(true);
    setError(null);
    setProgress(15);

    const progressTimer = setInterval(() => {
      setProgress((prev) => (prev < 88 ? prev + Math.floor(Math.random() * 12) + 5 : prev));
    }, 200);

    try {
      const res = await apiClient.post("/api/detect", {
        text: trimmed,
        models: selectedModels.length > 0 ? selectedModels : ["v2"],
        threshold: threshold / 100,
      });

      clearInterval(progressTimer);
      setProgress(100);

      const data: DetectionResponse = res.data;
      setResults(data.results || []);
      setMode(data.mode || "single");
      setLinguistics(data.linguistics);
      setSha256Hash(data.sha256_hash || "");

      if (data.results && data.results.length > 0) {
        onScanComplete?.(trimmed, data);
        onShowToast?.("Forensic analysis completed.", "success");
      }
    } catch (err) {
      clearInterval(progressTimer);
      const errMsg = extractErrorMessage(err);
      setError(errMsg);
      onShowToast?.(errMsg, "error");
    } finally {
      setLoading(false);
      setTimeout(() => setProgress(0), 400);
    }
  }, [text, selectedModels, threshold, onScanComplete, onShowToast]);

  const handleDownloadPDF = useCallback(async (targetResult?: DetectionResult, customFilename?: string) => {
    const resToExport = targetResult || results[0];
    if (!resToExport) return;

    try {
      const response = await apiClient.post(
        "/api/generate-pdf",
        {
          result: resToExport,
          filename: customFilename || "Verification_Report",
        },
        { responseType: "blob" }
      );

      const blob = new Blob([response.data], { type: "application/pdf" });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `TextScan_Forensic_Report_${resToExport.model_key || "v2"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
      onShowToast?.("Signed cryptographic PDF report downloaded.", "success");
    } catch (err) {
      onShowToast?.(extractErrorMessage(err), "error");
    }
  }, [results, onShowToast]);

  return {
    text,
    setText,
    selectedModels,
    setSelectedModels,
    threshold,
    setThreshold,
    showAdvanced,
    setShowAdvanced,
    results,
    setResults,
    mode,
    setMode,
    linguistics,
    setLinguistics,
    activeInspectorTab,
    setActiveInspectorTab,
    loading,
    error,
    progress,
    sha256Hash,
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
  };
}
