import React from "react";
import { Sparkles, Clock, ChevronDown, ChevronRight, Loader2 } from "lucide-react";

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
  return (
    <div className="flex flex-col gap-4">
      {/* HEADER & PRESETS */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono font-bold text-[#52637D] uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles size={13} className="text-[#3B49DF]" />
            Presets
          </span>
          {(["ai", "human", "hybrid"] as const).map((type) => (
            <button
              key={type}
              onClick={() => onSetSample(type)}
              className="bg-white border border-[#C8D6EB] hover:border-[#3B49DF] text-[#0B1E3B] hover:text-[#3B49DF] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            >
              {type === "ai" ? "AI Text" : type === "human" ? "Human Text" : "Hybrid"}
            </button>
          ))}
        </div>

        {historyCount > 0 && (
          <button
            onClick={onOpenHistory}
            className="flex items-center gap-1.5 text-xs text-[#52637D] hover:text-[#0B1E3B] bg-white border border-[#C8D6EB] hover:border-[#3B49DF] px-2.5 py-1 rounded-lg font-medium shadow-2xs transition-colors cursor-pointer"
          >
            <Clock size={13} />
            History ({historyCount})
          </button>
        )}
      </div>

      {/* TEXTAREA */}
      <div className="bg-white border border-[#C8D6EB] rounded-xl overflow-hidden shadow-xs focus-within:border-[#3B49DF] focus-within:ring-4 focus-within:ring-[#3B49DF]/10 transition-all duration-200">
        <textarea
          className="w-full h-[180px] p-3.5 resize-none focus:outline-none text-[14px] leading-relaxed text-[#0B1E3B] placeholder-[#64748B] font-sans"
          placeholder="Paste or write the text you want to analyze..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim() && !loading) {
              onDetect();
            }
          }}
        />
        <div className="flex items-center justify-between px-3.5 py-1.5 border-t border-[#E2E8F5] bg-[#FAFBFC] text-xs text-[#475569]">
          <span>
            {wordsCount > 0 ? (
              <>
                <span className="font-semibold text-[#0B1E3B]">{wordsCount}</span> words
                {wordsCount < 80 && (
                  <span className="text-amber-700 font-medium ml-1.5">
                    (80+ recommended for full forensic depth)
                  </span>
                )}
              </>
            ) : (
              "Ready for English text"
            )}
          </span>
          <span className="text-[#475569] font-mono text-[11px] font-semibold">
            {charsCount} chars
          </span>
        </div>
      </div>

      {/* METRICS STRIP */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F5] rounded-xl py-2 px-0 flex items-center divide-x divide-[#E2E8F5] shadow-2xs">
        {[
          {
            label: "Tokens",
            value: text.trim() ? (
              <>
                {tokensCount}{" "}
                <span className="text-[10px] text-[#475569] font-normal">
                  ({numChunks}f)
                </span>
              </>
            ) : (
              "—"
            ),
          },
          {
            label: "Words",
            value: wordsCount ? (
              <span>
                {wordsCount}
                {wordsCount < 80 && (
                  <span className="text-[10px] text-amber-700 block font-normal -mt-0.5">
                    &lt; 80 rec.
                  </span>
                )}
              </span>
            ) : (
              "—"
            ),
          },
          { label: "Chars", value: charsCount || "—" },
          {
            label: "Read Time",
            value: text.trim() ? `~${readTime} min` : "—",
          },
        ].map(({ label, value }) => (
          <div key={label} className="flex-1 text-center py-0.5 px-1">
            <div className="text-[10px] font-bold text-[#475569] uppercase tracking-wider">
              {label}
            </div>
            <div className="font-mono text-xs md:text-sm font-bold text-[#0B1E3B] mt-0.5">
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* ACTIVE MODELS (MULTI-SELECT CHECKLIST) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold text-[#52637D] uppercase tracking-wider">
            Active Models ({selectedModels.length} selected)
          </div>
          {selectedModels.length > 1 && (
            <span className="text-[10px] font-semibold text-[#3B49DF] bg-[#EEF2FF] px-2 py-0.5 rounded-md">
              Comparison Mode Active
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { key: "v2", name: "RoBERTa v2", sub: "5 AI models (Default)" },
            { key: "v1", name: "RoBERTa v1", sub: "ChatGPT only" },
            { key: "rf", name: "Stylometric RF", sub: "Statistical baseline" },
          ].map(({ key, name, sub }) => {
            const isChecked = selectedModels.includes(key);
            return (
              <label
                key={key}
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all duration-150 cursor-pointer select-none active:scale-[0.99] ${
                  isChecked
                    ? "bg-[#EEF2FF]/80 border-[#3B49DF] shadow-xs ring-1 ring-[#3B49DF]/20"
                    : "bg-white border-[#C8D6EB] hover:border-[#3B49DF]/50 hover:bg-[#F8FAFC] hover:shadow-2xs"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedModels([...selectedModels, key]);
                    } else {
                      if (selectedModels.length > 1) {
                        setSelectedModels(selectedModels.filter((m) => m !== key));
                      } else {
                        addToast("At least one model must remain selected.", "info");
                      }
                    }
                  }}
                  className="mt-0.5 rounded accent-[#3B49DF] cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-[#0B1E3B] leading-tight truncate">{name}</div>
                  <div className="text-[10px] text-[#52637D] mt-0.5 leading-snug">{sub}</div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* ADVANCED SETTINGS */}
      <div className="bg-white border border-[#C8D6EB] rounded-xl overflow-hidden shadow-2xs">
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="w-full p-3 flex items-center justify-between text-xs font-semibold text-[#0B1E3B] hover:bg-gray-50 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {showAdvanced ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            Advanced Detection Settings
          </span>
          <span className="text-[11px] font-mono font-bold text-[#3B49DF] bg-[#EEF2FF] px-2 py-0.5 rounded-md">
            Threshold: {threshold}%
          </span>
        </button>
        {showAdvanced && (
          <div className="p-4 border-t border-[#E2E8F5] bg-[#FBFCFF] space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-[#52637D]">Decision Threshold (%)</span>
              <span className="font-mono font-bold text-[#3B49DF]">{threshold}%</span>
            </div>
            <input
              type="range"
              min="1"
              max="99"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full accent-[#3B49DF] cursor-pointer"
            />
            <p className="text-[11px] text-[#52637D] leading-relaxed">
              Any text fragment with AI probability &ge; this threshold is flagged as artificially generated.
            </p>
          </div>
        )}
      </div>

      {/* ACTION BUTTONS */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          onClick={onDetect}
          disabled={loading || !text.trim()}
          className="bg-[#3B49DF] hover:bg-[#2F3AB2] active:scale-[0.98] disabled:bg-[#EEF2FF] disabled:text-[#64748B] disabled:border-[#D5E1F2] text-white border border-[#2F3AB2] font-semibold text-sm py-3 px-5 rounded-xl shadow-md shadow-[#3B49DF]/20 hover:shadow-lg hover:shadow-[#3B49DF]/25 transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Analyzing...
            </>
          ) : (
            "Detect text"
          )}
        </button>
        <button
          onClick={onClear}
          className="bg-white hover:bg-gray-50 active:scale-[0.98] hover:border-gray-300 text-[#475569] hover:text-[#0B1E3B] border border-[#C8D6EB] font-medium text-sm py-3 px-5 rounded-xl transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
        >
          Clear text
        </button>
      </div>
    </div>
  );
}
