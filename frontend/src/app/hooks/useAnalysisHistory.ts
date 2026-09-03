"use client";

import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import type { HistoryEntry, DetectionResponse } from "../types";

const STORAGE_KEY = "textscan_history";
const MAX_ENTRIES = 10;
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export function useAnalysisHistory() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  // Load from server SQL database on mount, fallback to sessionStorage
  useEffect(() => {
    let isMounted = true;
    axios
      .get(`${API_BASE}/api/saas/history`)
      .then((res) => {
        if (!isMounted) return;
        const dbRecords = res.data?.history || [];
        if (dbRecords.length > 0) {
          const formatted: HistoryEntry[] = dbRecords.map((r: any) => ({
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
              linguistics: null,
            },
          }));
          setHistory(formatted);
          return;
        }

        // If server history empty, check sessionStorage
        try {
          const saved = sessionStorage.getItem(STORAGE_KEY);
          if (saved) setHistory(JSON.parse(saved));
        } catch {}
      })
      .catch(() => {
        // Fallback to sessionStorage if offline
        try {
          const saved = sessionStorage.getItem(STORAGE_KEY);
          if (saved) setHistory(JSON.parse(saved));
        } catch {}
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const addEntry = useCallback(
    (inputText: string, result: DetectionResponse) => {
      const entry: HistoryEntry = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        textSnippet: inputText.trim().slice(0, 65) + (inputText.trim().length > 65 ? "..." : ""),
        fullText: inputText,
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
    []
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
    // Clear persistent SQL history on backend
    axios.delete(`${API_BASE}/api/saas/history`).catch(() => {});
  }, []);

  return { history, addEntry, clearHistory };
}
