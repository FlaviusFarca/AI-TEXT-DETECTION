import React from "react";
import { FileText, UploadCloud, Cpu, BarChart2 } from "lucide-react";

export type TabKey = "text" | "file" | "guide" | "metrics";

interface NavigationTabsProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
}

export function NavigationTabs({ activeTab, onSelectTab }: NavigationTabsProps) {
  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: "text", label: "Write / Paste text", icon: <FileText size={15} /> },
    { key: "file", label: "Upload file", icon: <UploadCloud size={15} /> },
    { key: "guide", label: "Model Guide", icon: <Cpu size={15} /> },
    { key: "metrics", label: "Performance Metrics", icon: <BarChart2 size={15} /> },
  ];

  return (
    <div
      role="tablist"
      aria-label="Detection sections"
      className="flex gap-2 border-b border-[#D5E1F2] mb-6 px-1 pb-1 overflow-x-auto scrollbar-none"
    >
      {tabs.map(({ key, label, icon }) => (
        <button
          key={key}
          role="tab"
          id={`tab-${key}`}
          aria-selected={activeTab === key}
          aria-controls={`panel-${key}`}
          onClick={() => onSelectTab(key)}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold text-xs md:text-sm transition-all whitespace-nowrap cursor-pointer shrink-0 active:scale-[0.98] ${
            activeTab === key
              ? "bg-[#3B49DF] text-white shadow-xs"
              : "text-[#475569] hover:text-[#0B1E3B] hover:bg-[#EEF2FF]/60"
          }`}
        >
          {icon}
          {label}
        </button>
      ))}
    </div>
  );
}
