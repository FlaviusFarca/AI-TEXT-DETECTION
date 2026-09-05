import React from "react";

export type TabKey = "text" | "file" | "guide" | "metrics";

interface NavigationTabsProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
}

export function NavigationTabs({ activeTab, onSelectTab }: NavigationTabsProps) {
  const tabs: { key: TabKey; fullLabel: string; shortLabel: string; logo: string }[] = [
    { key: "text", fullLabel: "Write / Paste text", shortLabel: "Text", logo: "/brand/tab_text.png" },
    { key: "file", fullLabel: "Upload file", shortLabel: "Upload", logo: "/brand/tab_upload.png" },
    { key: "guide", fullLabel: "Model Guide", shortLabel: "Guide", logo: "/brand/tab_guide.png" },
    { key: "metrics", fullLabel: "Performance Metrics", shortLabel: "Metrics", logo: "/brand/tab_metrics.png" },
  ];

  return (
    <div
      role="tablist"
      aria-label="Detection sections"
      className="grid grid-cols-4 sm:flex sm:flex-row gap-1.5 sm:gap-2.5 border-b border-slate-200/80 mb-6 sm:mb-7 px-0.5 pb-2.5 items-stretch sm:items-center"
    >
      {tabs.map(({ key, fullLabel, shortLabel, logo }) => (
        <button
          key={key}
          role="tab"
          id={`tab-${key}`}
          aria-label={fullLabel}
          aria-selected={activeTab === key}
          aria-controls={`panel-${key}`}
          onClick={() => onSelectTab(key)}
          className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2.5 px-2 sm:px-4 lg:px-4.5 py-1.5 sm:py-2 rounded-xl font-semibold text-xs sm:text-[13.5px] transition-all whitespace-nowrap cursor-pointer active:scale-[0.98] ${
            activeTab === key
              ? "bg-[#0B2C6B] text-white shadow-sm border border-[#0B2C6B]"
              : "bg-white/80 hover:bg-white text-[#475569] hover:text-[#0A192F] border border-slate-200/80 hover:border-slate-300 shadow-2xs"
          }`}
        >
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg overflow-hidden shrink-0 flex items-center justify-center p-0.5 bg-white shadow-xs border border-slate-200/50">
            <img src={logo} alt={shortLabel} className="w-full h-full object-contain" />
          </div>
          <span className="hidden sm:inline font-semibold tracking-[-0.01em]">{fullLabel}</span>
          <span className="inline sm:hidden font-medium text-[11px]">{shortLabel}</span>
        </button>
      ))}
    </div>
  );
}
