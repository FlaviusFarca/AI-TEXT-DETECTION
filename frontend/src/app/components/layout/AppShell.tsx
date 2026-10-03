"use client";

import React, { useState, useEffect, ReactNode } from "react";
import { SaaSTopNavbar } from "../saas/SaaSTopNavbar";
import { NavigationTabs, type TabKey } from "../NavigationTabs";
import { PricingModal } from "../saas/PricingModal";
import { ApiKeysModal } from "../saas/ApiKeysModal";
import { ShareReportModal } from "../saas/ShareReportModal";
import { AuthModal } from "../saas/AuthModal";
import { HistoryDrawer } from "../text-tab/HistoryDrawer";
import { DetectionResult, HistoryEntry } from "../../types";
import { apiClient, extractErrorMessage } from "../../services/api";
import { useLanguage } from "../../context/LanguageContext";
import { useMounted } from "../../hooks/useMounted";

interface AppShellProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  history: HistoryEntry[];
  clearHistory: () => void;
  onDeleteHistory?: (id: string | number) => void;
  onRestoreHistory: (entry: HistoryEntry) => void;
  shareTargetResult: DetectionResult | null;
  showShareModal: boolean;
  setShowShareModal: (open: boolean) => void;
  showHistoryDrawer: boolean;
  setShowHistoryDrawer: (open: boolean) => void;
  onShowToast: (msg: string, type: "success" | "error" | "info") => void;
  threshold?: number;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  history,
  clearHistory,
  onDeleteHistory,
  onRestoreHistory,
  shareTargetResult,
  showShareModal,
  setShowShareModal,
  showHistoryDrawer,
  setShowHistoryDrawer,
  onShowToast,
  threshold,
  children,
}: AppShellProps) {
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showApiKeysModal, setShowApiKeysModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const { t } = useLanguage();
  const isMounted = useMounted();
  const [cookieDismissed, setCookieDismissed] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const dismissed = localStorage.getItem("textscan_cookie_notice");
      if (!dismissed) {
        setCookieDismissed(false);
      }
    }
  }, []);

  const handleDismissCookie = () => {
    setCookieDismissed(true);
    if (typeof window !== "undefined") {
      localStorage.setItem("textscan_cookie_notice", "dismissed");
    }
  };

  const handleSelectPlan = async (plan: string) => {
    try {
      if (plan === "Free Starter") {
        await apiClient.post("/api/saas/update-plan", { plan });
        onShowToast("Plan successfully updated to Free Starter.", "success");
        setShowPricingModal(false);
        return;
      }

      try {
        const checkoutRes = await apiClient.post<{ checkout_url?: string; status?: string; message?: string }>("/api/saas/create-checkout-session", {
          plan,
          success_url: `${window.location.origin}?checkout=success&plan=${encodeURIComponent(plan)}`,
          cancel_url: `${window.location.origin}?checkout=cancelled`,
        });
        if (checkoutRes.data?.checkout_url) {
          window.location.href = checkoutRes.data.checkout_url;
          return;
        }
        if (checkoutRes.data?.status === "unconfigured") {
          onShowToast(checkoutRes.data.message || "Online checkout is currently unconfigured. Please contact sales to upgrade.", "info");
          setShowPricingModal(false);
          return;
        }
      } catch (e: unknown) {
        const errObj = e as { response?: { status?: number; data?: { detail?: string } } };
        if (errObj?.response?.status === 503) {
          onShowToast(errObj?.response?.data?.detail || "Payment gateway is currently unconfigured. Please contact sales to upgrade.", "info");
          setShowPricingModal(false);
          return;
        }
      }

      const paymentToken = `pay_sandbox_${Date.now()}`;
      await apiClient.post("/api/saas/update-plan", { plan, payment_token: paymentToken });
      onShowToast(`Plan successfully updated to ${plan}.`, "success");
    } catch (err: unknown) {
      const errObj = err as { response?: { status?: number } };
      if (errObj?.response?.status === 503) {
        onShowToast("Online checkout is currently unconfigured in this environment. Please contact sales or administrator.", "info");
      } else {
        onShowToast(extractErrorMessage(err) || "Failed to update plan", "error");
      }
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
        onToast={onShowToast}
      />

      <ShareReportModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        result={shareTargetResult}
        onToast={onShowToast}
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
        onDeleteEntry={onDeleteHistory}
        onRestore={onRestoreHistory}
        threshold={threshold}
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

      {/* ── TECHNICAL COOKIE NOTICE (GDPR / EPRIVACY COMPLIANCE) ── */}
      {isMounted && !cookieDismissed && (
        <aside
          aria-label="Essential cookie notice"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 p-3.5 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-xl flex items-center justify-between gap-3 text-xs text-slate-600 animate-in fade-in slide-in-from-bottom-2 duration-300"
        >
          <p className="leading-relaxed">
            {t("cookie.message")}
          </p>
          <button
            onClick={handleDismissCookie}
            className="shrink-0 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl text-xs transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            {t("cookie.accept")}
          </button>
        </aside>
      )}
    </div>
  );
}
