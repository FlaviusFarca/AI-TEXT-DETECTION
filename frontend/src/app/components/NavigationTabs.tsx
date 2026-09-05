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
      className="grid grid-cols-4 sm:flex sm:flex-row gap-2 sm:gap-3 border-b border-slate-200/80 mb-8 px-0.5 pb-3.5 items-stretch"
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
          className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-3 px-2 sm:px-5 lg:px-6 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl font-semibold text-xs sm:text-[14px] lg:text-[15px] transition-all whitespace-nowrap cursor-pointer active:scale-[0.98] ${
            activeTab === key
              ? "bg-[#0B2C6B] text-white shadow-md shadow-[#0B2C6B]/15 border border-[#0B2C6B]"
              : "bg-white/80 hover:bg-white text-[#475569] hover:text-[#0A192F] border border-slate-200/80 hover:border-slate-300 shadow-xs"
          }`}
        >
          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg overflow-hidden shrink-0 flex items-center justify-center p-1 bg-white shadow-xs border border-slate-200/50">
            <img src={logo} alt={shortLabel} className="w-full h-full object-contain" />
          </div>
          <span className="hidden sm:inline font-semibold tracking-[-0.01em]">{fullLabel}</span>
          <span className="inline sm:hidden font-medium text-[11px]">{shortLabel}</span>
        </button>
      ))}
    </div>
  );
}
