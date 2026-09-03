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
      className="grid grid-cols-4 sm:flex sm:flex-row gap-1.5 sm:gap-2 border-b border-[#D5E1F2] mb-6 px-0.5 pb-1"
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
          className={`flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl font-semibold text-xs md:text-sm transition-all whitespace-nowrap cursor-pointer active:scale-[0.98] ${
            activeTab === key
              ? "bg-[#3B49DF] text-white shadow-xs"
              : "text-[#475569] hover:text-[#0B1E3B] hover:bg-[#EEF2FF]/60"
          }`}
        >
          <div className="w-4 h-4 rounded-sm overflow-hidden shrink-0 flex items-center justify-center p-0.5 bg-white/90 shadow-2xs">
            <img src={logo} alt={shortLabel} className="w-full h-full object-contain" />
          </div>
          <span className="hidden sm:inline">{fullLabel}</span>
          <span className="inline sm:hidden">{shortLabel}</span>
        </button>
      ))}
    </div>
  );
}
