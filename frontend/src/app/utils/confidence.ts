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
