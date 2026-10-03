// TextScan — API Response Types

export interface TextSegment {
  text: string;
  ai_prob: number;
  is_data: boolean;
}

export interface DetectionResult {
  model_key: string;
  model?: string;
  label: string;
  ai_percentage: number;
  prob_ai: number;
  prob_human: number;
  num_chunks: number;
  threshold_pct?: number;
  source_filename?: string;
  high_ai_segments: TextSegment[];
  all_segments: TextSegment[];
  sha256_hash?: string;
  timestamp?: string;
  language_warning?: string;
  language_info?: LanguageInfo;
  confidence_interval?: {
    lower: number;
    upper: number;
    margin_of_error: number;
  };
  inference_time_ms?: number;
}

export interface FeatureAttribution {
  feature: string;
  value: string;
  direction: "ai" | "human" | "neutral";
  impact: string;
}

export interface LanguageInfo {
  language: string;
  is_english: boolean;
  confidence?: number;
  warning?: string | null;
}

export interface LinguisticsData {
  wps?: number;
  ari?: number;
  ttr?: number;
  formal_pct?: number;
  flesch?: number;
  avg_word_len?: number;
  sentiment?: string;
  num_words?: number;
  words_per_sentence?: number;
  ari_score?: number;
  type_token_ratio?: number;
  formal_suffixes_pct?: number;
  feature_attributions?: FeatureAttribution[];
  language_info?: LanguageInfo;
}

export interface DetectionResponse {
  mode: "single" | "compare";
  results: DetectionResult[];
  linguistics?: LinguisticsData;
  sha256_hash?: string;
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
  threshold_pct?: number;
  high_ai_segments: TextSegment[];
  all_segments?: TextSegment[];
  sha256_hash?: string;
}

export interface LoadedFile {
  filename: string;
  text: string;
  char_count: number;
  error?: string;
  is_csv?: boolean;
  csv_cols?: string[];
}

export type InspectorTab = "overview" | "sentences" | "linguistics";

export interface HistoryEntry {
  id: string | number;
  timestamp: string;
  textSnippet: string;
  fullText?: string;
  response: DetectionResponse;
}

export interface ParsedFileDto {
  filename: string;
  text?: string;
  char_count?: number;
  error?: string;
  is_csv?: boolean;
  csv_cols?: string[];
}

export interface ParseFilesResponse {
  files: ParsedFileDto[];
}
