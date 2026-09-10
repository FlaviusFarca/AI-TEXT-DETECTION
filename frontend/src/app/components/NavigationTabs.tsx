import React from "react";
import Image from "next/image";
import { useLanguage } from "../context/LanguageContext";
import { ASSET_PATHS } from "../utils/assets";

export type TabKey = "text" | "file" | "guide" | "metrics";

interface NavigationTabsProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
}

export function NavigationTabs({ activeTab, onSelectTab }: NavigationTabsProps) {
  const { t } = useLanguage();
  const tabs: { key: TabKey; fullLabel: string; shortLabel: string; logo: string }[] = [
    { key: "text", fullLabel: t("nav.text"), shortLabel: "Text", logo: ASSET_PATHS.tabs.text },
    { key: "file", fullLabel: t("nav.file"), shortLabel: "Upload", logo: ASSET_PATHS.tabs.file },
    { key: "guide", fullLabel: t("nav.guide"), shortLabel: "Guide", logo: ASSET_PATHS.tabs.guide },
    { key: "metrics", fullLabel: t("nav.metrics"), shortLabel: "Metrics", logo: ASSET_PATHS.tabs.metrics },
  ];

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const nextIdx = (index + 1) % tabs.length;
      onSelectTab(tabs[nextIdx].key);
      document.getElementById(`tab-${tabs[nextIdx].key}`)?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prevIdx = (index - 1 + tabs.length) % tabs.length;
      onSelectTab(tabs[prevIdx].key);
      document.getElementById(`tab-${tabs[prevIdx].key}`)?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Detection sections"
      className="grid grid-cols-4 sm:flex sm:flex-row gap-1 bg-slate-100/90 border border-slate-200/60 rounded-xl p-1 mb-6 sm:mb-8 shadow-2xs"
    >
      {tabs.map(({ key, fullLabel, shortLabel, logo }, index) => (
        <button
          key={key}
          role="tab"
          id={`tab-${key}`}
          aria-label={fullLabel}
          aria-selected={activeTab === key}
          aria-controls={`panel-${key}`}
          tabIndex={activeTab === key ? 0 : -1}
          onKeyDown={(e) => handleKeyDown(e, index)}
          onClick={() => onSelectTab(key)}
          className={`group flex items-center justify-center gap-1.5 sm:gap-2.5 px-2 sm:px-4 py-2 sm:py-2.2 text-xs sm:text-sm transition-all duration-150 whitespace-nowrap cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
            activeTab === key
              ? "bg-white text-[#4F46E5] font-semibold shadow-xs border border-[#4F46E5]/30 ring-1 ring-[#4F46E5]/15"
              : "text-slate-500 hover:text-slate-900 hover:bg-white/50 border border-transparent"
          }`}
        >
          <div className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 flex items-center justify-center">
            <Image
              src={logo}
              alt=""
              width={20}
              height={20}
              aria-hidden="true"
              className={`w-full h-full object-contain transition-all duration-150 ${
                activeTab === key ? "opacity-100 scale-105" : "opacity-50 group-hover:opacity-100"
              }`}
            />
          </div>
          <span className="hidden sm:inline tracking-[-0.01em]">{fullLabel}</span>
          <span className="inline sm:hidden text-[11px] font-medium">{shortLabel}</span>
        </button>
      ))}
    </div>
  );
}
