"use client";

import React from "react";
import Image from "next/image";
import { Check } from "lucide-react";
import { ASSET_PATHS } from "../../utils/assets";

export interface ModelOption {
  key: string;
  name: string;
  sub: string;
  logo: string;
}

export const AVAILABLE_MODELS: ModelOption[] = [
  {
    key: "v2",
    name: "RoBERTa v2",
    sub: "Multi-model (Default)",
    logo: ASSET_PATHS.models.v2,
  },
  {
    key: "v1",
    name: "RoBERTa v1",
    sub: "ChatGPT focus",
    logo: ASSET_PATHS.models.v1,
  },
];

interface ModelSelectorProps {
  selectedModels: string[];
  onChange: (models: string[]) => void;
  onWarning?: (msg: string) => void;
  label?: string;
  showEnsembleShortcut?: boolean;
}

export function ModelSelector({
  selectedModels,
  onChange,
  onWarning,
  label = "Active models",
  showEnsembleShortcut = true,
}: ModelSelectorProps) {
  const toggleModel = (key: string) => {
    const isChecked = selectedModels.includes(key);
    if (isChecked) {
      if (selectedModels.length > 1) {
        onChange(selectedModels.filter((m) => m !== key));
      } else if (onWarning) {
        onWarning("At least one model must remain selected.");
      }
    } else {
      onChange([...selectedModels, key]);
    }
  };

  const selectAll = () => {
    onChange(["v2", "v1"]);
  };

  return (
    <div className="space-y-2">
      {/* Header bar */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">
            {label} · {selectedModels.length} selected
          </span>
        </div>

        {showEnsembleShortcut && (
          <button
            type="button"
            onClick={selectAll}
            className="text-[11px] font-medium text-[#4F46E5] hover:text-[#4338CA] transition-colors cursor-pointer active:scale-95"
          >
            Select all models
          </button>
        )}
      </div>

      {/* Models Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="group" aria-label="Detection models">
        {AVAILABLE_MODELS.map(({ key, name, sub, logo }) => {
          const isChecked = selectedModels.includes(key);
          return (
            <div
              key={key}
              role="checkbox"
              aria-checked={isChecked}
              aria-label={`${name}: ${sub}`}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  toggleModel(key);
                }
              }}
              onClick={() => toggleModel(key)}
              className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all duration-150 cursor-pointer select-none active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                isChecked
                  ? "bg-white border-[#4F46E5] shadow-sm ring-1 ring-[#4F46E5]/25"
                  : "bg-slate-50/60 border-slate-200/80 hover:border-slate-300 hover:bg-white text-slate-600"
              }`}
            >
              {/* Checkbox indicator */}
              <div
                aria-hidden="true"
                className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-all duration-150 ${
                  isChecked
                    ? "bg-[#4F46E5] border-[#4F46E5] text-white shadow-2xs"
                    : "bg-white border-slate-300"
                }`}
              >
                {isChecked && <Check size={11} strokeWidth={3} />}
              </div>

              {/* Model logo image */}
              <div className="w-8 h-8 rounded-lg border border-slate-200/80 bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                <Image
                  src={logo}
                  alt={name}
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Details */}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-[#0F172A] leading-tight truncate">{name}</div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-snug truncate">{sub}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
