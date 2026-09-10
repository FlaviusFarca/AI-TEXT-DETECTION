import React, { useState, useEffect } from "react";
import {
  Clock,
  ChevronDown,
  ChevronRight,
  Loader2,
  AlertCircle,
  ClipboardPaste,
  Copy,
  Check,
  Trash2,
} from "lucide-react";
import { ModelSelector } from "../common/ModelSelector";
import { RECOMMENDED_MIN_WORDS, SHORT_TEXT_WORD_THRESHOLD } from "../../constants/config";
import { SAMPLES } from "../../constants/samples";
import { useMounted } from "../../hooks/useMounted";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";

const LOADING_STAGES = [
  "Partitioning sliding text chunks...",
  "Computing RoBERTa attention vectors...",
  "Correlating stylometric features...",
  "Calibrating forensic certainty...",
];

interface TextEditorPanelProps {
  text: string;
  setText: (text: string) => void;
  loading: boolean;
  selectedModels: string[];
  setSelectedModels: (models: string[]) => void;
  threshold: number;
  setThreshold: (t: number) => void;
  showAdvanced: boolean;
  setShowAdvanced: (show: boolean) => void;
  wordsCount: number;
  charsCount: number;
  readTime: number;
  tokensCount: number;
  historyCount: number;
  onOpenHistory: () => void;
  onDetect: () => void;
  onClear: () => void;
  addToast: (msg: string, type: "success" | "error" | "info") => void;
}

export function TextEditorPanel({
  text,
  setText,
  loading,
  selectedModels,
  setSelectedModels,
  threshold,
  setThreshold,
  showAdvanced,
  setShowAdvanced,
  wordsCount,
  charsCount,
  readTime,
  tokensCount,
  historyCount,
  onOpenHistory,
  onDetect,
  onClear,
  addToast,
}: TextEditorPanelProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isMounted = useMounted();
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const quotaLimit = user?.words_limit ?? 1500;

  useEffect(() => {
    if (!loading) {
      setLoadingStepIdx(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStepIdx((prev) => (prev + 1) % LOADING_STAGES.length);
    }, 650);
    return () => {
      clearInterval(interval);
      setLoadingStepIdx(0);
    };
  }, [loading]);

  const handlePaste = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
        const clipText = await navigator.clipboard.readText();
        if (clipText) {
          setText(clipText);
          addToast("Text pasted from clipboard", "info");
          return;
        }
      }
      addToast("Clipboard is empty or access unavailable", "info");
    } catch {
      addToast("Clipboard permission required to paste directly", "error");
    }
  };

  const handleCopy = async () => {
    if (!text.trim()) return;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        addToast("Text copied to clipboard", "success");
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      addToast("Failed to copy text", "error");
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* QUICK UTILITY & ACTION BAR (PASTE, COPY, CLEAR, SAMPLES, HISTORY) */}
      <div className="flex items-center justify-between gap-2 flex-wrap pb-0.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePaste}
            title="Paste text from clipboard"
            className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-[#4F46E5] bg-white hover:bg-indigo-50/50 border border-slate-200/90 hover:border-indigo-200 shadow-2xs px-2.5 py-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            <ClipboardPaste size={13} className="text-slate-500" />
            <span>Paste</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!text.trim()}
            title="Copy text to clipboard"
            className={`inline-flex items-center gap-1.5 text-xs border shadow-2xs px-2.5 py-1.5 rounded-lg font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
              !text.trim()
                ? "bg-slate-50 text-slate-400 border-slate-200/50 cursor-not-allowed shadow-none"
                : "bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border-slate-200/90 cursor-pointer"
            }`}
          >
            {copied ? (
              <>
                <Check size={13} className="text-emerald-600" />
                <span className="text-emerald-700 font-semibold">Copied!</span>
              </>
            ) : (
              <>
                <Copy size={13} className="text-slate-500" />
                <span>Copy</span>
              </>
            )}
          </button>

          {text.trim().length > 0 && (
            <button
              type="button"
              onClick={onClear}
              title="Clear text"
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 bg-white hover:bg-rose-50/60 border border-slate-200/80 hover:border-rose-200 shadow-2xs px-2.5 py-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          )}

          {/* Quick Benchmark Samples */}
          <div className="hidden sm:flex items-center gap-1 pl-1.5 ml-1 border-l border-slate-200">
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider pr-0.5 select-none">
              Sample:
            </span>
            <button
              type="button"
              onClick={() => setText(SAMPLES.human)}
              className="text-[11px] font-medium text-slate-600 hover:text-emerald-700 bg-slate-100/70 hover:bg-emerald-50 border border-slate-200/70 hover:border-emerald-200 px-2 py-0.5 rounded-md transition-colors cursor-pointer active:scale-[0.98]"
            >
              Human
            </button>
            <button
              type="button"
              onClick={() => setText(SAMPLES.ai)}
              className="text-[11px] font-medium text-slate-600 hover:text-rose-700 bg-slate-100/70 hover:bg-rose-50 border border-slate-200/70 hover:border-rose-200 px-2 py-0.5 rounded-md transition-colors cursor-pointer active:scale-[0.98]"
            >
              AI
            </button>
            <button
              type="button"
              onClick={() => setText(SAMPLES.hybrid)}
              className="text-[11px] font-medium text-slate-600 hover:text-amber-700 bg-slate-100/70 hover:bg-amber-50 border border-slate-200/70 hover:border-amber-200 px-2 py-0.5 rounded-md transition-colors cursor-pointer active:scale-[0.98]"
            >
              Hybrid
            </button>
          </div>
        </div>

        {/* History drawer button */}
        {isMounted && historyCount > 0 && (
          <button
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-[#4F46E5] bg-white hover:bg-slate-50 border border-slate-200/90 shadow-2xs px-3 py-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            <Clock size={12} className="text-slate-400" />
            <span>History</span>
            <span className="font-mono tabular-nums text-[10.5px] text-slate-500">({historyCount})</span>
          </button>
        )}
      </div>

      {/* TEXTAREA (DOMINANT HERO WORKBENCH CANVAS WITH INTEGRATED STATS FOOTER) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden focus-within:border-[#4F46E5] focus-within:ring-4 focus-within:ring-[#4F46E5]/10 focus-within:shadow-md transition-all duration-200 shadow-xs">
        <label htmlFor="text-analysis-input" className="sr-only">
          Text for AI detection analysis
        </label>
        <textarea
          id="text-analysis-input"
          aria-label="Text for AI detection analysis"
          className="w-full min-h-[260px] sm:min-h-[290px] p-5 sm:p-6 resize-none focus:outline-none text-[15px] font-normal leading-relaxed text-slate-900 placeholder:text-slate-400 font-sans"
          placeholder="Paste or write English text for forensic analysis..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
        />

        {/* INTEGRATED LIVE TELEMETRY BAR (CONTEXTUAL STATUS & WORD METER) */}
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 sm:px-6 py-2.5 border-t border-slate-100 transition-colors duration-200 text-xs ${
          text.trim().length > 0 ? "bg-slate-50/90" : "bg-slate-50/50"
        }`}>
          {/* Status feedback indicator */}
          <div className="flex items-center gap-2">
            {text.trim().length === 0 ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-400 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
                <span>Ready for English text</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 bg-emerald-50/90 border border-emerald-200/70 px-2 py-0.5 rounded-md text-[11px] animate-in fade-in duration-150">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                <span>Ready for analysis</span>
              </span>
            )}
          </div>

          {/* Integrated Word Counter & Telemetry */}
          <div className="flex items-center gap-2 sm:gap-3 font-mono tabular-nums text-[11px] text-slate-500 flex-wrap">
            <span>
              <strong className="text-slate-900 font-semibold">{wordsCount.toLocaleString()}</strong>
              <span className="text-slate-400"> / {quotaLimit.toLocaleString()} words</span>
              {wordsCount > 0 && wordsCount < RECOMMENDED_MIN_WORDS && (
                <span className="text-amber-700 ml-1.5 font-sans text-[10.5px]">
                  ({RECOMMENDED_MIN_WORDS}+ rec.)
                </span>
              )}
            </span>
            {wordsCount > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <span>
                  <strong className="text-slate-900 font-semibold">{charsCount.toLocaleString()}</strong> chars
                </span>
                <span className="hidden sm:inline text-slate-300">·</span>
                <span className="hidden sm:inline">
                  <strong className="text-slate-900 font-semibold">{tokensCount}</strong> tokens
                </span>
                <span className="hidden md:inline text-slate-300">·</span>
                <span className="hidden md:inline font-sans text-slate-500">
                  ~{readTime} min read
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* SHORT TEXT CALIBRATION NOTICE */}
      {wordsCount > 0 && wordsCount < SHORT_TEXT_WORD_THRESHOLD && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50/70 border border-amber-200/80 text-amber-800 text-xs animate-fadeIn">
          <AlertCircle size={14} className="text-amber-600 shrink-0" />
          <span>
            Short text sample (&lt;{SHORT_TEXT_WORD_THRESHOLD} words) – stylometric accuracy is calibrated for {RECOMMENDED_MIN_WORDS}+ words.
          </span>
        </div>
      )}

      {/* ACTIVE MODELS */}
      <ModelSelector
        selectedModels={selectedModels}
        onChange={setSelectedModels}
        onWarning={(msg) => addToast(msg, "info")}
        label="Active Models"
        showEnsembleShortcut={true}
      />

      {/* ADVANCED SETTINGS */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs">
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-inset"
        >
          <span className="flex items-center gap-2">
            {showAdvanced ? <ChevronDown size={14} className="text-slate-500" /> : <ChevronRight size={14} className="text-slate-500" />}
            Advanced Detection Settings
          </span>
          <span className="text-[10.5px] font-mono tabular-nums font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
            Threshold: {threshold}%
          </span>
        </button>
        {showAdvanced && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-slate-700">Decision Threshold</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">{threshold}%</span>
            </div>
            <input
              type="range"
              min="1"
              max="99"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full accent-[#4F46E5] cursor-pointer"
            />
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {t("editor.threshold_desc")}
            </p>
          </div>
        )}
      </div>

      {/* ACTION BUTTONS (HIGH-CRAFT PRIMARY BRAND ACTION & DEMOTED GHOST ACTION) */}
      <div className="w-full flex items-center gap-3 pt-1">
        <button
          onClick={onDetect}
          disabled={loading || !text.trim()}
          className={`flex-[3] sm:flex-[2.5] font-display text-sm tracking-tight py-3 px-5 sm:px-6 rounded-xl transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
            loading
              ? "bg-[#4F46E5] text-white cursor-wait shadow-sm border border-[#4338CA]"
              : !text.trim()
              ? "bg-[#EEF2FF] text-[#6366F1] border border-[#C7D2FE] font-bold cursor-not-allowed shadow-none"
              : "bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-[0_4px_14px_rgba(79,70,229,0.3)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.4)] border border-[#4338CA] font-bold active:scale-[0.98] cursor-pointer"
          }`}
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin shrink-0 text-white" />
              <span className="truncate text-xs sm:text-sm font-semibold text-white">
                {(() => {
                  const stageKey = `loading.stage_${loadingStepIdx}`;
                  const translated = t(stageKey);
                  return translated !== stageKey ? translated : LOADING_STAGES[loadingStepIdx] || LOADING_STAGES[0];
                })()}
              </span>
            </>
          ) : (
            <span className="font-bold">Detect text</span>
          )}
        </button>

        <button
          onClick={onClear}
          disabled={!text.trim() || loading}
          className={`flex-1 font-medium text-sm py-3 px-4 rounded-xl transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
            !text.trim() || loading
              ? "bg-transparent text-slate-300 border border-slate-200/50 cursor-not-allowed shadow-none"
              : "bg-transparent hover:bg-slate-100/80 text-slate-600 hover:text-slate-900 border border-slate-200/90 hover:border-slate-300 shadow-2xs active:scale-[0.98] cursor-pointer"
          }`}
        >
          Clear text
        </button>
      </div>
    </div>
  );
}
