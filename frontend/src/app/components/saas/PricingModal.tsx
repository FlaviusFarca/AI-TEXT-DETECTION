"use client";

import React, { useState, useEffect } from "react";
import { X, Check, Shield, Layers, Building2, Zap } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useFocusTrap } from "../../hooks/useFocusTrap";

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlan?: string;
  onSelectPlan?: (planName: string) => void;
}

export function PricingModal({
  isOpen,
  onClose,
  currentPlan = "Free Starter",
  onSelectPlan,
}: PricingModalProps) {
  const { t } = useLanguage();
  const [annualBilling, setAnnualBilling] = useState(true);
  const modalRef = useFocusTrap(isOpen, onClose);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const plans = [
    {
      id: "free",
      name: "Free Starter",
      desc: "For occasional academic validation and individual evaluation.",
      priceMonthly: 0,
      priceAnnual: 0,
      words: "5,000 words / month",
      icon: Shield,
      features: [
        "RoBERTa v2 primary neural model",
        "Sentence-level segment inspection",
        "Standard web GUI access",
        "Basic linguistic statistics (ARI, TTR)",
        "Single file upload at a time",
      ],
      cta: "Current Plan",
      isCurrent: currentPlan === "Free Starter",
      highlight: false,
    },
    {
      id: "pro",
      name: "Pro Researcher",
      desc: "For researchers, professors, and technical editors requiring multi-model certainty.",
      priceMonthly: 29,
      priceAnnual: 24,
      words: "150,000 words / month",
      icon: Layers,
      features: [
        "All 3 Forensic Engines (Multi-model comparison)",
        "Priority GPU acceleration (sub-500ms inference)",
        "Batch processing (up to 50 files simultaneously)",
        "Official PDF reports with SHA-256 signatures",
        "Chrome & Google Docs add-on integration",
        "Full history persistence & export to CSV",
      ],
      cta: "Upgrade to Pro",
      isCurrent: currentPlan === "Pro Researcher",
      highlight: true,
    },
    {
      id: "institutional",
      name: "Institutional & Lab",
      desc: "For universities, academic departments, and publishing houses.",
      priceMonthly: 199,
      priceAnnual: 159,
      words: "2,000,000 words / month",
      icon: Building2,
      features: [
        "Everything in Pro with unlimited team seats",
        "50 Dedicated REST API Keys with high rate-limits",
        "Canvas / Moodle / Blackboard LTI integration",
        "Zero Data Retention SLA (guaranteed non-storage)",
        "Custom decision threshold presets per department",
        "Dedicated account manager & 99.9% uptime SLA",
      ],
      cta: "Activate Institutional",
      isCurrent: currentPlan === "Institutional & Lab" || currentPlan === "Institutional",
      highlight: false,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto overscroll-contain">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-xs transition-opacity duration-200"
      />

      {/* Modal Container */}
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pricing-modal-title"
        className="relative w-full max-w-5xl bg-white border border-slate-200 rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-8 z-10 overflow-y-auto max-h-[92vh] my-auto animate-in fade-in zoom-in-95 duration-200 focus:outline-none"
      >
        
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close pricing modal"
          className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:outline-none"
        >
          <X size={20} />
        </button>

        {/* Title & Billing Toggle */}
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-[#4F46E5] text-[11px] font-mono font-bold uppercase tracking-wider mb-2 border border-indigo-100">
            <Zap size={12} />
            Subscription Plans
          </div>
          <h2 id="pricing-modal-title" className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            {t("pricing.title")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
            {t("pricing.subtitle")}
          </p>

          {/* Billing Cycle Toggle */}
          <div className="mt-5 inline-flex items-center gap-2 p-1 rounded-2xl bg-slate-50 border border-slate-200">
            <button
              onClick={() => setAnnualBilling(false)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                !annualBilling
                  ? "bg-white text-[#0F172A] shadow-2xs"
                  : "text-slate-500 hover:text-[#4F46E5]"
              }`}
            >
              {t("pricing.monthly")}
            </button>
            <button
              onClick={() => setAnnualBilling(true)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                annualBilling
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <span>{t("pricing.annual")}</span>
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-md ${
                  annualBilling ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800"
                }`}
              >
                Save up to 20%
              </span>
            </button>
          </div>
        </div>

        {/* Plan Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((p) => {
            const Icon = p.icon;
            const price = annualBilling ? p.priceAnnual : p.priceMonthly;

            return (
              <div
                key={p.id}
                className={`rounded-2xl p-4 sm:p-6 flex flex-col justify-between transition-all duration-200 relative ${
                  p.highlight
                    ? "bg-white border-2 border-slate-900 shadow-md ring-1 ring-slate-900/10"
                    : "bg-white border border-slate-200/80 hover:border-slate-300"
                }`}
              >
                {p.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] font-mono font-medium tracking-wider uppercase px-3 py-0.5 rounded-full shadow-xs">
                    Most Popular
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center border border-slate-200 shadow-2xs">
                      <Icon size={18} />
                    </div>
                    <span className="text-[11px] font-mono font-medium text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                      {p.words}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#0F172A]">{p.name}</h3>
                  <p className="text-xs text-[#475569] mt-1 leading-relaxed min-h-[36px]">{p.desc}</p>

                  {/* Price */}
                  <div className="my-5 flex items-baseline gap-1">
                    <span className="font-display text-3xl font-extrabold text-[#0F172A] tracking-tight">
                      ${price}
                    </span>
                    <span className="text-xs text-[#475569] font-medium">/ month</span>
                    {annualBilling && price > 0 && (
                      <span className="text-[10px] text-[#475569] ml-1">billed annually</span>
                    )}
                  </div>

                  {/* Features List */}
                  <div className="space-y-2.5 pt-4 border-t border-slate-100 text-xs text-[#0F172A]">
                    {p.features.map((f, i) => (
                      <div key={i} className="flex items-start gap-2.5">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          p.id === 'free' ? 'bg-slate-50 text-slate-400' :
                          p.id === 'pro' ? 'bg-slate-100 text-slate-900' :
                          'bg-emerald-50 text-emerald-600'
                        }`}>
                          <Check size={11} strokeWidth={2.5} />
                        </div>
                        <span className="leading-snug">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CTA Button */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    disabled={p.isCurrent}
                    onClick={() => {
                      if (onSelectPlan) onSelectPlan(p.name);
                      onClose();
                    }}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                      p.isCurrent
                        ? "bg-slate-100 text-[#64748B] border border-slate-200 cursor-default"
                        : p.highlight
                        ? "bg-slate-900 hover:bg-slate-800 text-white shadow-xs border border-black/10"
                        : "bg-white hover:bg-slate-50 text-[#0F172A] border border-slate-200/80 hover:border-slate-300 shadow-2xs"
                    }`}
                  >
                    {p.cta}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Guarantee */}
        <div className="mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569]">
          <div className="flex items-center gap-2">
            <Shield size={14} className="text-[#4F46E5]" />
            <span>Zero Data Retention SLA: Customer text is never used to train neural models.</span>
          </div>
          <div className="font-mono text-[11px] text-[#475569]">
            Instant activation · Cancel anytime
          </div>
        </div>
      </div>
    </div>
  );
}
