import type { TextSegment } from "../types";
import { SHORT_TEXT_WORD_THRESHOLD } from "../constants/config";

export interface ConfidenceAssessment {
  confidence: "High Confidence" | "Moderate Confidence" | "Borderline Confidence" | "Low Confidence (Short Sample)";
  totalWords: number;
}

/**
 * Calibrates classification confidence based on document volume and statistical probability margin.
 */
export function calculateConfidence(
  probAi: number,
  allSegments?: TextSegment[]
): ConfidenceAssessment {
  const totalWords =
    allSegments?.reduce(
      (acc, s) => acc + (s.text ? s.text.trim().split(/\s+/).length : 0),
      0
    ) || 0;

  if (totalWords > 0 && totalWords < SHORT_TEXT_WORD_THRESHOLD) {
    return { confidence: "Low Confidence (Short Sample)", totalWords };
  }
  if (probAi >= 75 || probAi <= 25) {
    return { confidence: "High Confidence", totalWords };
  }
  if (probAi >= 60 || probAi <= 40) {
    return { confidence: "Moderate Confidence", totalWords };
  }
  return { confidence: "Borderline Confidence", totalWords };
}

export interface ConfidenceInterval {
  lower: number;
  upper: number;
  margin: number;
}

/**
 * Calculates the 95% confidence interval for classification probability.
 * Accounts for finite-sample uncertainty where shorter texts have a larger error margin.
 *
 * @param probAi Synthetic probability percentage [0..100]
 * @param sampleTokens Estimated token or chunk sample size (default 100)
 */
export function getConfidenceInterval(probAi: number, sampleTokens: number = 100): ConfidenceInterval {
  const p = Math.max(0.01, Math.min(0.99, probAi / 100));
  const n = Math.max(5, sampleTokens);
  // 95% confidence level z-score = 1.96
  const z = 1.96;
  const standardError = Math.sqrt((p * (1 - p)) / n);
  const margin = Math.round(z * standardError * 100);
  const lower = Math.max(0, Math.round(probAi - margin));
  const upper = Math.min(100, Math.round(probAi + margin));
  return { lower, upper, margin };
}

