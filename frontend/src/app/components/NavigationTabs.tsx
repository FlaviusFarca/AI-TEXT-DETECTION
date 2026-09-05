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
      className="grid grid-cols-4 sm:flex sm:flex-row gap-0 border-b border-slate-200 mb-8 sm:mb-10"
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
          className={`group flex items-center justify-center gap-2 px-1 sm:px-4 lg:px-5 py-2.5 sm:py-3 text-xs sm:text-sm transition-colors duration-200 whitespace-nowrap cursor-pointer -mb-px border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
            activeTab === key
              ? "border-[#2563EB] text-[#0F172A] font-semibold"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <img
            src={logo}
            alt=""
            aria-hidden="true"
            className={`w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0 hidden sm:block transition-opacity duration-200 ${
              activeTab === key ? "opacity-100" : "opacity-60 group-hover:opacity-100"
            }`}
          />
          <span className="hidden sm:inline tracking-[-0.01em]">{fullLabel}</span>
          <span className="inline sm:hidden">{shortLabel}</span>
        </button>
      ))}
    </div>
  );
}
