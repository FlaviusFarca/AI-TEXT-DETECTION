"use client";

import React, { useState, ReactNode } from "react";
import { SaaSTopNavbar } from "../saas/SaaSTopNavbar";
import { NavigationTabs, type TabKey } from "../NavigationTabs";
import { PricingModal } from "../saas/PricingModal";
import { ApiKeysModal } from "../saas/ApiKeysModal";
import { ShareReportModal } from "../saas/ShareReportModal";
import { AuthModal } from "../saas/AuthModal";
import { HistoryDrawer } from "../text-tab/HistoryDrawer";
import { DetectionResult, HistoryEntry } from "../../types";
import { apiClient } from "../../services/api";

interface AppShellProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  history: HistoryEntry[];
  clearHistory: () => void;
  onRestoreHistory: (entry: HistoryEntry) => void;
  shareTargetResult: DetectionResult | null;
  showShareModal: boolean;
  setShowShareModal: (open: boolean) => void;
  showHistoryDrawer: boolean;
  setShowHistoryDrawer: (open: boolean) => void;
  onShowToast: (msg: string, type: "success" | "error" | "info") => void;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  history,
  clearHistory,
  onRestoreHistory,
  shareTargetResult,
  showShareModal,
  setShowShareModal,
  showHistoryDrawer,
  setShowHistoryDrawer,
  onShowToast,
  children,
}: AppShellProps) {
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showApiKeysModal, setShowApiKeysModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const handleSelectPlan = async (plan: string) => {
    try {
      const paymentToken = plan === "Free Starter" ? undefined : `pay_sandbox_${Date.now()}`;
      await apiClient.post("/api/saas/update-plan", { plan, payment_token: paymentToken });
      onShowToast(`Plan successfully updated to ${plan}.`, "success");
    } catch (err: any) {
      onShowToast(err?.response?.data?.detail || "Failed to update plan", "error");
    }
    setShowPricingModal(false);
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#0F172A] font-sans pb-28 sm:pb-36 selection:bg-[#4F46E5] selection:text-white">
      {/* ── SAAS TOP APPLICATION HEADER ── */}
      <SaaSTopNavbar
        onOpenPricing={() => setShowPricingModal(true)}
        onOpenApiKeys={() => setShowApiKeysModal(true)}
        onOpenAuth={() => setShowAuthModal(true)}
        onNavigateHome={() => onSelectTab("text")}
      />

      <main className="max-w-6xl mx-auto pt-6 px-6">
        {/* ── NAVIGATION TABS ── */}
        <NavigationTabs activeTab={activeTab} onSelectTab={onSelectTab} />

        {/* ── WORKSPACE TABS CONTENT ── */}
        {children}
      </main>

      {/* ── MODALS & DRAWERS ── */}
      <PricingModal
        isOpen={showPricingModal}
        onClose={() => setShowPricingModal(false)}
        onSelectPlan={handleSelectPlan}
      />

      <ApiKeysModal
        isOpen={showApiKeysModal}
        onClose={() => setShowApiKeysModal(false)}
      />

      <ShareReportModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        result={shareTargetResult}
      />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={(msg) => onShowToast(msg, "success")}
      />

      <HistoryDrawer
        showHistory={showHistoryDrawer}
        setShowHistory={setShowHistoryDrawer}
        history={history}
        clearHistory={clearHistory}
        onRestore={onRestoreHistory}
      />

      {/* ── FOOTER: SYSTEM STATUS & LEGAL LINKS ── */}
      <footer className="max-w-6xl mx-auto px-6 pt-16 pb-6 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200/60 mt-12">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
          <span className="font-mono text-[11px] text-slate-600">TextScan Engine v2.4 · Operational</span>
        </div>
        <div className="flex items-center gap-4 text-[11.5px]">
          <a href="/privacy" className="hover:text-slate-900 transition-colors">
            Privacy Policy (GDPR)
          </a>
          <span>·</span>
          <a href="/terms" className="hover:text-slate-900 transition-colors">
            Terms of Service
          </a>
          <span>·</span>
          <span className="text-slate-400">&copy; 2026 TextScan AI Forensics</span>
        </div>
      </footer>
    </div>
  );
}
