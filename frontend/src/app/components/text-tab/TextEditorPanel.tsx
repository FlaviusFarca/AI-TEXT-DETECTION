import React, { useState, useEffect } from "react";
import { Clock, ChevronDown, ChevronRight, Loader2, AlertCircle } from "lucide-react";
import { ModelSelector } from "../common/ModelSelector";
import { RECOMMENDED_MIN_WORDS, SHORT_TEXT_WORD_THRESHOLD } from "../../constants/config";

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
  numChunks: number;
  historyCount: number;
  onSetSample: (type: "ai" | "human" | "hybrid") => void;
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
  numChunks,
  historyCount,
  onSetSample,
  onOpenHistory,
  onDetect,
  onClear,
  addToast,
}: TextEditorPanelProps) {
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);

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

  return (
    <div className="flex flex-col gap-4">
      {/* HEADER UTILITY BAR (HISTORY) */}
      {historyCount > 0 && (
        <div className="flex items-center justify-end pb-0.5">
          <button
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200/80 shadow-2xs px-3 py-1.5 rounded-xl font-medium transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <Clock size={12} className="text-slate-400" />
            <span>History</span>
            <span className="font-mono tabular-nums text-[10.5px] text-slate-500">({historyCount})</span>
          </button>
        </div>
      )}

      {/* TEXTAREA (DOMINANT HERO WORKBENCH CANVAS WITH INTEGRATED STATS FOOTER) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/5 transition-all duration-150 shadow-xs">
        <label htmlFor="text-analysis-input" className="sr-only">
          Text for AI detection analysis
        </label>
        <textarea
          id="text-analysis-input"
          aria-label="Text for AI detection analysis"
          className="w-full min-h-[300px] sm:min-h-[340px] p-6 sm:p-7 resize-none focus:outline-none text-[15px] font-normal leading-relaxed text-slate-900 placeholder:text-slate-400 font-sans"
          placeholder="Paste or write English text for forensic analysis..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim() && !loading) {
              onDetect();
            }
          }}
        />

        {/* INTEGRATED LIVE TELEMETRY BAR (NOTION/LINEAR CANVAS FOOTER) */}
        <div className="flex flex-wrap items-center justify-between px-5 sm:px-6 py-2.5 border-t border-slate-100 bg-slate-50/70 text-xs">
          {/* Left stats: words, chars, tokens, read-time */}
          <div className="flex items-center gap-3 sm:gap-4 font-mono tabular-nums text-[11px] text-slate-500">
            {wordsCount > 0 ? (
              <>
                <span>
                  <strong className="text-slate-900 font-semibold">{wordsCount.toLocaleString()}</strong> words
                  {wordsCount < RECOMMENDED_MIN_WORDS && (
                    <span className="text-amber-700 ml-1.5 font-sans text-[11px]">
                      ({RECOMMENDED_MIN_WORDS}+ rec.)
                    </span>
                  )}
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  <strong className="text-slate-900 font-semibold">{charsCount.toLocaleString()}</strong> chars
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  <strong className="text-slate-900 font-semibold">{tokensCount}</strong> tokens
                </span>
                <span className="hidden md:inline text-slate-300">·</span>
                <span className="hidden md:inline font-sans text-slate-500">
                  ~{readTime} min read
                </span>
              </>
            ) : (
              <span className="font-sans text-slate-400 font-normal">Ready for English text</span>
            )}
          </div>

          {/* Right: Quick shortcut */}
          <div className="font-mono text-[11px] text-slate-500 hidden sm:flex items-center gap-1.5">
            <span className="text-slate-400">Run:</span>
            <kbd className="px-2 py-0.5 bg-white border border-slate-200 border-b-[2px] rounded text-[10px] text-slate-700 font-mono shadow-2xs font-medium tracking-tight">
              ⌘/Ctrl + ↵
            </kbd>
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

      {/* ACTIVE MODELS (SHARED ACCESSIBLE COMPONENT) */}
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
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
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
              className="w-full accent-slate-900 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Any text fragment with AI probability &ge; this threshold is flagged as artificially generated.
            </p>
          </div>
        )}
      </div>

      {/* ACTION BUTTONS (HIGH-CRAFT PRIMARY ACTION & DEMOTED GHOST ACTION) */}
      <div className="flex items-center gap-2.5 pt-0.5">
        <button
          onClick={onDetect}
          disabled={loading || !text.trim()}
          className={`flex-1 max-w-md font-display font-medium text-sm tracking-tight py-2.5 px-4 sm:px-6 rounded-xl transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
            loading
              ? "bg-slate-900 text-white cursor-wait shadow-xs border border-black/10"
              : !text.trim()
              ? "bg-slate-100 text-slate-400 border border-slate-200/80 cursor-not-allowed font-medium shadow-none"
              : "bg-slate-900 hover:bg-slate-800 text-white shadow-xs hover:shadow active:scale-[0.98] border border-black/10 cursor-pointer"
          }`}
        >
          {loading ? (
            <>
              <Loader2 size={15} className="animate-spin shrink-0 text-slate-300" />
              <span className="truncate text-xs sm:text-sm font-medium text-white">{LOADING_STAGES[loadingStepIdx]}</span>
            </>
          ) : (
            "Detect text"
          )}
        </button>
        <button
          onClick={onClear}
          disabled={!text.trim() || loading}
          className={`w-auto px-5 font-medium text-sm py-2.5 rounded-xl transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
            !text.trim() || loading
              ? "bg-transparent text-slate-300 border border-slate-200/50 cursor-not-allowed shadow-none"
              : "bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200/90 hover:border-slate-300 shadow-2xs active:scale-[0.98] cursor-pointer"
          }`}
        >
          Clear text
        </button>
      </div>
    </div>
  );
}
