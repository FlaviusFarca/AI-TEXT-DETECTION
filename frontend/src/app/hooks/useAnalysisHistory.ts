"use client";

import { useState, useEffect, useCallback } from "react";
import type { HistoryEntry, DetectionResponse } from "../types";

const STORAGE_KEY = "textscan_history";
const MAX_ENTRIES = 5;

export function useAnalysisHistory() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  // Load from sessionStorage strictly after client mount to prevent SSR hydration mismatch
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        setHistory(JSON.parse(saved));
      }
    } catch {
      // ignore
    }
  }, []);

  const addEntry = useCallback(
    (inputText: string, result: DetectionResponse) => {
      const first = result.results[0];
      const entry: HistoryEntry = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        textPreview: inputText.trim().slice(0, 65) + (inputText.trim().length > 65 ? "..." : ""),
        aiPct: first.ai_percentage,
        label: first.label,
      };

      setHistory((prev) => {
        const updated = [entry, ...prev].slice(0, MAX_ENTRIES);
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // sessionStorage not available (e.g. private mode with storage blocked)
        }
        return updated;
      });
    },
    []
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { history, addEntry, clearHistory };
}
