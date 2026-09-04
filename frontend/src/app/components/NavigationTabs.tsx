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
      className="grid grid-cols-4 sm:flex sm:flex-row gap-1.5 sm:gap-2 border-b border-slate-200/80 mb-6 px-0.5 pb-2"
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
          className={`flex items-center justify-center gap-2 px-2.5 sm:px-4 py-2.5 rounded-xl font-semibold text-xs md:text-sm transition-all whitespace-nowrap cursor-pointer active:scale-[0.98] ${
            activeTab === key
              ? "bg-[#0B2C6B] text-white shadow-sm"
              : "text-slate-600 hover:text-[#0A192F] hover:bg-slate-100/80"
          }`}
        >
          <div className="w-5 h-5 rounded-md overflow-hidden shrink-0 flex items-center justify-center p-0.5 bg-white shadow-2xs">
            <img src={logo} alt={shortLabel} className="w-full h-full object-contain" />
          </div>
          <span className="hidden sm:inline">{fullLabel}</span>
          <span className="inline sm:hidden">{shortLabel}</span>
        </button>
      ))}
    </div>
  );
}
