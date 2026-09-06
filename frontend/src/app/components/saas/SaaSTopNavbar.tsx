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
    <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-black/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
        
        {/* LEFT: BRAND */}
        <div className="flex items-center gap-2.5 select-none">
          <div className="w-8 h-8 rounded-lg bg-[#0F172A] text-white p-1.5 flex items-center justify-center shrink-0 shadow-sm">
            <img src="/brand/icon.png" alt="TextScan Logo" className="w-full h-full object-contain filter invert" />
          </div>
          <div className="flex items-center gap-2">
            <div className="font-display font-bold text-base tracking-tight leading-none text-[#0F172A]">
              TextScan
            </div>
            <span className="font-mono text-[10px] font-medium tracking-wider text-slate-500 bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 rounded">
              STUDIO
            </span>
          </div>
        </div>

        {/* RIGHT: ACTIONS AND PROFILE */}
        <div className="flex items-center gap-2.5 sm:gap-3">

          {/* Upgrade Plan Button (Linear/Raycast high-craft monochrome CTA) */}
          <button
            onClick={onOpenPricing}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-xs border border-black/10 focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <ArrowUpRight size={13} className="text-slate-400" />
            <span>Upgrade</span>
          </button>

          {/* Developer API Trigger */}
          <button
            onClick={onOpenApiKeys}
            title="Developer API & Keys"
            className="hidden sm:flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 hover:border-slate-300 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-2xs focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <Code2 size={13} className="text-slate-500" />
            <span>API</span>
          </button>

          {/* SUBTLE VERTICAL SEPARATOR */}
          <div className="h-4 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          {/* User Profile Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              aria-label="User menu"
              aria-expanded={showProfileMenu}
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg border border-slate-200/90 hover:border-slate-300 bg-white transition-colors cursor-pointer shadow-2xs focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <div className="w-6 h-6 rounded-md bg-[#0F172A] text-white flex items-center justify-center font-bold text-[10px]">
                FF
              </div>
              <ChevronDown size={12} className="text-[#64748B]" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200/90 rounded-xl shadow-xl p-1.5 text-xs z-50 animate-in fade-in duration-150">
                <div className="px-3 py-2 border-b border-slate-100">
                  <div className="font-bold text-[#0F172A]">Flavius Farca</div>
                  <div className="text-[11px] text-[#64748B] truncate">developer@textscan.ai</div>
                  <div className="mt-1.5 inline-flex items-center gap-1 bg-slate-100 text-slate-700 font-medium text-[10px] px-2 py-0.5 rounded-md border border-slate-200/80">
                    <Zap size={10} className="text-amber-500" />
                    {currentPlan}
                  </div>

                  {/* Word Usage Meter */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="text-slate-500 font-medium">Monthly Word Meter</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                        {wordsUsed.toLocaleString()} / {wordsLimit.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-slate-900 h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.round((wordsUsed / wordsLimit) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="py-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenPricing();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-slate-50 text-[#0F172A] font-medium transition-colors cursor-pointer"
                  >
                    <CreditCard size={14} className="text-slate-500" />
                    <span>Manage Subscription</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenApiKeys();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-slate-50 text-[#0F172A] font-medium transition-colors cursor-pointer"
                  >
                    <KeyRound size={14} className="text-slate-500" />
                    <span>API Keys &amp; Webhooks</span>
                  </button>
                  <button
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-slate-50 text-[#0F172A] font-medium transition-colors cursor-pointer"
                  >
                    <Settings size={14} />
                    <span>Account Settings</span>
                  </button>
                </div>

                <div className="pt-1 border-t border-slate-100">
                  <button
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-rose-50 text-rose-600 font-medium transition-colors cursor-pointer"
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
