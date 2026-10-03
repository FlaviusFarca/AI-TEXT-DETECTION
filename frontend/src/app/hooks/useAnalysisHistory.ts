"use client";

import { useState, useEffect, useCallback } from "react";
import apiClient from "../services/api";
import type { HistoryEntry, DetectionResponse } from "../types";

const STORAGE_KEY = "textscan_history";
const MAX_ENTRIES = 10;

interface DbScanRecord {
  id: string | number;
  timestamp?: string;
  source_filename?: string;
  text_snippet?: string;
  full_text?: string;
  word_count?: number;
  char_count?: number;
  prob_ai: number;
  prob_human: number;
  verdict: string;
  model_key?: string;
  sha256_hash?: string;
}

interface UseAnalysisHistoryOptions {
  onToast?: (msg: string, type: "info" | "error" | "success") => void;
}

export function useAnalysisHistory(options?: UseAnalysisHistoryOptions) {
  // Synchronously initialize from sessionStorage so guest/local entries are instantly accessible
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Load from server SQL database on mount and merge with local history
  useEffect(() => {
    let isMounted = true;
    apiClient
      .get<{ history: DbScanRecord[] }>("/api/saas/history")
      .then((res) => {
        if (!isMounted) return;
        const dbRecords = res.data?.history || [];
        if (dbRecords.length > 0) {
          const formatted: HistoryEntry[] = dbRecords.map((r: DbScanRecord) => ({
            id: r.id,
            timestamp: r.timestamp || new Date().toISOString(),
            textSnippet: r.text_snippet ? r.text_snippet.slice(0, 65) + (r.text_snippet.length > 65 ? "..." : "") : "Scan",
            fullText: r.full_text || r.text_snippet || "",
            response: {
              results: [
                {
                  model_key: r.model_key || "v2",
                  label: r.verdict,
                  prob_ai: r.prob_ai,
                  prob_human: r.prob_human,
                  ai_percentage: r.prob_ai,
                  num_chunks: 1,
                  high_ai_segments: [],
                  all_segments: [],
                  sha256_hash: r.sha256_hash,
                },
              ],
              mode: "single",
            },
          }));

          // Merge server entries with any pending local entries
          setHistory((prev) => {
            const serverIds = new Set(formatted.map((f) => f.id));
            const pendingLocal = prev.filter((p) => !serverIds.has(p.id));
            const merged = [...pendingLocal, ...formatted].slice(0, MAX_ENTRIES);
            try {
              sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
      })
      .catch(() => {
        // Retain local sessionStorage entries on network failure
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const addEntry = useCallback(
    (inputText: string, result: DetectionResponse) => {
      if (inputText.length > 20000) {
        options?.onToast?.("History preview truncated to 20,000 characters to conserve storage.", "info");
      }
      const entry: HistoryEntry = {
        id: typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" 
          ? crypto.randomUUID() 
          : `hist_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        timestamp: new Date().toISOString(),
        textSnippet: inputText.trim().slice(0, 65) + (inputText.trim().length > 65 ? "..." : ""),
        // Client-only ephemeral buffer: capped to 20,000 characters and isolated to sessionStorage (never sent to backend)
        fullText: inputText.slice(0, 20000),
        response: result,
      };

      setHistory((prev) => {
        const updated = [entry, ...prev].slice(0, MAX_ENTRIES);
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    },
    [options]
  );

  const deleteEntry = useCallback((id: string | number) => {
    setHistory((prev) => {
      const updated = prev.filter((item) => String(item.id) !== String(id));
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    // If it is a numeric ID from SQL database, delete from server
    const numericId = typeof id === "number" ? id : parseInt(String(id), 10);
    if (!isNaN(numericId)) {
      apiClient.delete(`/api/saas/history/${numericId}`).catch(() => {});
    }
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
    // Clear persistent SQL history on backend
    apiClient.delete("/api/saas/history").catch(() => {});
  }, []);

  return { history, addEntry, clearHistory, deleteEntry };
}
