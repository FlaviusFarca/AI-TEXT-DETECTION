// TextScan — Core Configuration Constants
// Eliminates magic numbers and hardcoded values across the frontend codebase.

export const BORDERLINE_THRESHOLD_RATIO = 0.6; // 60% of threshold marks borderline band
export const PERCENT_TO_RATIO = 100; // Factor to convert percentage (0-100) to ratio (0.0-1.0)
export const RECOMMENDED_MIN_WORDS = 80; // Minimum words recommended for reliable transformer classification
export const SHORT_TEXT_WORD_THRESHOLD = 35; // Threshold below which sample is flagged as short text
export const FILE_UPLOAD_PAGE_SIZE = 10; // Documents per page in batch ingestion table
export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB max document file size
export const RATE_LIMIT_PER_MINUTE = 120; // Default REST API rate limit ceiling
export const DEFAULT_API_TIMEOUT = 60000; // 60s request timeout for deep neural inference
export const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export const SUPPORTED_FILE_EXTENSIONS = [".pdf", ".docx", ".txt", ".md", ".csv"] as const;
export const SUPPORTED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/csv",
] as const;
