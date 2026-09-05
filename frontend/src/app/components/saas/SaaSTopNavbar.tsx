"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  CreditCard,
  KeyRound,
  ArrowUpRight,
  ChevronDown,
  LogOut,
  Settings,
  Code2,
  Zap,
} from "lucide-react";

interface SaaSTopNavbarProps {
  wordsUsed?: number;
  wordsLimit?: number;
  currentPlan?: string;
  onOpenPricing: () => void;
  onOpenApiKeys: () => void;
}

export function SaaSTopNavbar({
  wordsUsed = 2160,
  wordsLimit = 5000,
  currentPlan = "Free Starter",
  onOpenPricing,
  onOpenApiKeys,
}: SaaSTopNavbarProps) {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close menu on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        
        {/* LEFT: BRAND */}
        <div className="flex items-center gap-3 select-none">
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 p-1 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
            <img src="/brand/icon.png" alt="TextScan Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="font-display font-black text-lg tracking-tight leading-none">
              <span className="text-[#0F172A]">Text</span>
              <span className="text-[#0B2C6B]">Scan</span>
            </div>
            <div className="text-[10px] font-mono font-medium text-[#64748B] uppercase tracking-wider mt-1">
              AI Detection
            </div>
          </div>
        </div>

        {/* RIGHT: ACTIONS AND PROFILE */}
        <div className="flex items-center gap-3 sm:gap-4 md:gap-4.5">

          {/* Upgrade Plan Button (High-End Monetization CTA) */}
          <button
            onClick={onOpenPricing}
            className="flex items-center gap-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-[0_2px_8px_rgba(37,99,235,0.25)] hover:shadow-[0_4px_14px_rgba(37,99,235,0.35)] hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <ArrowUpRight size={13} className="text-blue-200" />
            <span>Upgrade</span>
          </button>

          {/* Developer API Trigger */}
          <button
            onClick={onOpenApiKeys}
            title="Developer API & Keys"
            className="hidden sm:flex items-center gap-1.5 bg-white hover:bg-slate-50 text-[#0F172A] border border-slate-200/80 hover:border-[#2563EB] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-2xs focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <Code2 size={13} className="text-[#2563EB]" />
            <span>API</span>
          </button>

          {/* SUBTLE VERTICAL SEPARATOR */}
          <div className="h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          {/* User Profile Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-slate-200/80 hover:border-[#2563EB] bg-white transition-colors cursor-pointer shadow-2xs focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div className="w-7 h-7 rounded-lg bg-[#0F172A] text-white flex items-center justify-center font-bold text-xs">
                FF
              </div>
              <ChevronDown size={13} className="text-[#64748B]" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200/80 rounded-2xl shadow-xl p-2 text-xs z-50 animate-in fade-in duration-150">
                <div className="px-3 py-2 border-b border-[#E2E8F0]">
                  <div className="font-bold text-[#0F172A]">Flavius Farca</div>
                  <div className="text-[11px] text-[#64748B] truncate">developer@textscan.ai</div>
                  <div className="mt-1.5 inline-flex items-center gap-1 bg-[#EFF6FF] text-[#2563EB] font-semibold text-[10px] px-2 py-0.5 rounded-md border border-[#BFDBFE]">
                    <Zap size={10} />
                    {currentPlan}
                  </div>
                </div>

                <div className="py-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenPricing();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-[#EFF6FF] hover:text-[#2563EB] text-[#0F172A] font-medium transition-colors cursor-pointer"
                  >
                    <CreditCard size={14} />
                    <span>Manage Subscription</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenApiKeys();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-[#EFF6FF] hover:text-[#2563EB] text-[#0F172A] font-medium transition-colors cursor-pointer"
                  >
                    <KeyRound size={14} />
                    <span>API Keys &amp; Webhooks</span>
                  </button>
                  <button
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-slate-50 text-[#0F172A] font-medium transition-colors cursor-pointer"
                  >
                    <Settings size={14} />
                    <span>Account Settings</span>
                  </button>
                </div>

                <div className="pt-1 border-t border-[#E2E8F0]">
                  <button
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-rose-50 text-rose-600 font-medium transition-colors cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
