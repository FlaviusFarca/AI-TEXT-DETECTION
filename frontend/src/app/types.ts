// TextScan — API Response Types

export interface TextSegment {
  text: string;
  ai_prob: number;
  is_data: boolean;
}

export interface DetectionResult {
  model_key: string;
  label: string;
  ai_percentage: number;
  prob_ai: number;
  prob_human: number;
  num_chunks: number;
  high_ai_segments: TextSegment[];
  all_segments: TextSegment[];
}

export interface LinguisticsData {
  wps: number;
  ari: number;
  ttr: number;
  formal_pct: number;
}

export interface DetectionResponse {
  mode: "single" | "compare";
  results: DetectionResult[];
  linguistics?: LinguisticsData;
}

export interface BatchResult {
  source_filename: string;
  model: string;
  model_key: string;
  label: string;
  ai_percentage: number;
  prob_ai: number;
  prob_human: number;
  num_chunks: number;
  high_ai_segments: TextSegment[];
}

export interface LoadedFile {
  filename: string;
  text: string;
  char_count: number;
  is_csv?: boolean;
  csv_cols?: string[];
}

export interface HistoryEntry {
  id: number;
  timestamp: string;
  textPreview: string;
  aiPct: number;
  label: string;
}
