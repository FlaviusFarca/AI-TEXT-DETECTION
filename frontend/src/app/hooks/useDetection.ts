"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { DetectionResult, DetectionResponse, LinguisticsData, InspectorTab } from "../types";
import { apiClient, extractErrorMessage } from "../services/api";
import { useQuota } from "../context/QuotaContext";
import { useLanguage } from "../context/LanguageContext";

interface UseDetectionProps {
  onScanComplete?: (text: string, response: DetectionResponse) => void;
  onShowToast?: (msg: string, type: "success" | "error" | "info") => void;
  preferBackgroundPolling?: boolean;
}

export function useDetection({ onScanComplete, onShowToast, preferBackgroundPolling = false }: UseDetectionProps = {}) {
  const { refreshQuota } = useQuota();
  const { t } = useLanguage();
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const draftTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      if (draftTimeoutRef.current) {
        clearTimeout(draftTimeoutRef.current);
        draftTimeoutRef.current = null;
      }
    };
  }, []);

  const [text, setTextInternal] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        return sessionStorage.getItem("textscan_draft_text") || "";
      } catch {
        return "";
      }
    }
    return "";
  });

  const setText = useCallback((newText: string) => {
    setTextInternal(newText);
    if (typeof window !== "undefined") {
      if (draftTimeoutRef.current) clearTimeout(draftTimeoutRef.current);
      if (!newText) {
        try {
          sessionStorage.removeItem("textscan_draft_text");
        } catch {}
      } else {
        // Debounce storage writes to avoid UI lag on massive (150,000 char) documents
        draftTimeoutRef.current = setTimeout(() => {
          try {
            sessionStorage.setItem("textscan_draft_text", newText);
          } catch {}
        }, 300);
      }
    }
  }, []);
  const [selectedModels, setSelectedModels] = useState<string[]>(["v2"]);
  const [threshold, setThreshold] = useState<number>(50);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [results, setResults] = useState<DetectionResult[]>([]);
  const [mode, setMode] = useState<"single" | "compare">("single");
  const [linguistics, setLinguistics] = useState<LinguisticsData | undefined>(undefined);
  const [activeInspectorTab, setActiveInspectorTab] = useState<InspectorTab>("overview");
  const [loading, setLoading] = useState<boolean>(false);
  const [isPollingTask, setIsPollingTask] = useState<boolean>(false);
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
  }, [setText]);

  const restoreAnalysis = useCallback((entry: { fullText?: string; textSnippet: string; response: DetectionResponse }) => {
    setText(entry.fullText || entry.textSnippet || "");
    if (entry.response) {
      if (entry.response.results) {
        setResults(entry.response.results);
      }
      if (entry.response.linguistics) {
        setLinguistics(entry.response.linguistics);
      }
      if (entry.response.mode) {
        setMode(entry.response.mode);
      }
      if (entry.response.sha256_hash) {
        setSha256Hash(entry.response.sha256_hash);
      } else if (entry.response.results?.[0]?.sha256_hash) {
        setSha256Hash(entry.response.results[0].sha256_hash);
      }
      setError(null);
    }
  }, [setText]);

  const pollTaskResult = useCallback(async (taskId: string, timeoutMs = 60000): Promise<DetectionResponse> => {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      const pollRes = await apiClient.get<{
        task_id: string;
        status: "queued" | "processing" | "completed" | "failed";
        progress?: number;
        result?: DetectionResponse;
        error?: string;
      }>(`/api/tasks/${taskId}`);

      const data = pollRes.data;
      if (typeof data.progress === "number") {
        setProgress(data.progress);
      }

      if (data.status === "completed" && data.result) {
        return data.result;
      }

      if (data.status === "failed") {
        throw new Error(data.error || "Background detection task failed on server.");
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error("Background detection task timed out.");
  }, []);

  const handleDetect = useCallback(async (opts?: { useTaskPolling?: boolean }) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const offlineMsg = t("toast.offline");
      setError(offlineMsg);
      onShowToast?.(offlineMsg, "error");
      return;
    }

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

    const shouldUsePolling = opts?.useTaskPolling ?? preferBackgroundPolling;

    try {
      let data: DetectionResponse;

      if (shouldUsePolling) {
        setIsPollingTask(true);
        setProgress(10);
        let taskCreated = false;
        try {
          const taskInit = await apiClient.post<{ task_id: string; status: string; progress?: number; poll_url: string }>(
            "/api/tasks/detect",
            {
              text: trimmed,
              models: selectedModels.length > 0 ? selectedModels : ["v2"],
              threshold: threshold / 100,
            }
          );
          taskCreated = true;
          setProgress(taskInit.data.progress || 15);
          data = await pollTaskResult(taskInit.data.task_id);
        } catch (pollErr) {
          if (taskCreated) {
            // Task was already initialized and quota deducted on server; propagate error to prevent double deduction
            throw pollErr;
          }
          console.warn("Background task init unavailable, falling back to direct detect:", pollErr);
          const res = await apiClient.post("/api/detect", {
            text: trimmed,
            models: selectedModels.length > 0 ? selectedModels : ["v2"],
            threshold: threshold / 100,
          });
          data = res.data;
        }
      } else {
        // Dynamic simulated progression during network flight
        setProgress(20);
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = setInterval(() => {
          setProgress((prev) => (prev < 85 ? Math.min(85, prev + Math.floor(Math.random() * 10 + 4)) : prev));
        }, 150);
        try {
          const res = await apiClient.post("/api/detect", {
            text: trimmed,
            models: selectedModels.length > 0 ? selectedModels : ["v2"],
            threshold: threshold / 100,
          });
          if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
          }
          setProgress(90);
          data = res.data;
        } catch (e) {
          if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
          }
          throw e;
        }
      }

      setResults(data.results || []);
      setMode(data.mode || "single");
      setLinguistics(data.linguistics);
      setSha256Hash(data.sha256_hash || "");

      setProgress(100);

      if (data.results && data.results.length > 0) {
        onScanComplete?.(trimmed, data);
        refreshQuota();
        onShowToast?.("Forensic analysis completed.", "success");
      }
    } catch (err) {
      const errMsg = extractErrorMessage(err);
      setError(errMsg);
      onShowToast?.(errMsg, "error");
      setProgress(0);
    } finally {
      setLoading(false);
      setIsPollingTask(false);
      setTimeout(() => setProgress(0), 400);
    }
  }, [text, selectedModels, threshold, preferBackgroundPolling, pollTaskResult, onScanComplete, onShowToast, t, refreshQuota]);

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
    isPollingTask,
    handleClear,
    restoreAnalysis,
    handleDownloadPDF,
  };
}
