"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ShieldCheck,
  CreditCard,
  KeyRound,
  Sparkles,
  ChevronDown,
  Check,
  LogOut,
  Settings,
  Code2,
  Building2,
  Zap,
} from "lucide-react";

interface SaaSTopNavbarProps {
  wordsUsed: number;
  wordsLimit: number;
  currentPlan: string;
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
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [currentWorkspace, setCurrentWorkspace] = useState("Personal Research");

  const profileRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
      if (workspaceRef.current && !workspaceRef.current.contains(e.target as Node)) {
        setShowWorkspaceMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const usagePercent = Math.min(100, Math.round((wordsUsed / wordsLimit) * 100));

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#D5E1F2] shadow-2xs">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        
        {/* LEFT: BRAND & WORKSPACE SELECTOR */}
        <div className="flex items-center gap-3 md:gap-5">
          <div className="flex items-center gap-3 select-none">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#D5E1F2] p-1 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
              <img src="/brand/icon.png" alt="TextScan Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-display font-black text-base tracking-tight text-[#0B1E3B] leading-none">
                TextScan<span className="text-[#3B49DF] ml-0.5">SaaS</span>
              </div>
              <div className="text-[10px] font-mono font-medium text-[#475569] uppercase tracking-wider mt-1">
                Forensic Intelligence
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-[#D5E1F2] hidden sm:block" />

          {/* Workspace Switcher */}
          <div ref={workspaceRef} className="relative hidden sm:block">
            <button
              onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-[#D5E1F2] hover:border-[#3B49DF]/50 bg-[#F8FAFC] text-xs font-semibold text-[#0B1E3B] hover:bg-[#EEF2FF]/40 transition-colors cursor-pointer"
            >
              <div className="w-6 h-6 rounded-md border border-[#D5E1F2] bg-white p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src={
                    currentWorkspace === "University Lab"
                      ? "/brand/ws_academic.png"
                      : currentWorkspace === "Editorial Desk"
                      ? "/brand/ws_editorial.png"
                      : "/brand/ws_personal.png"
                  }
                  alt={currentWorkspace}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="truncate max-w-[130px]">{currentWorkspace}</span>
              <ChevronDown size={12} className="text-[#475569]" />
            </button>

            {showWorkspaceMenu && (
              <div className="absolute left-0 mt-1.5 w-56 bg-white border border-[#D5E1F2] rounded-xl shadow-lg p-1.5 text-xs z-50 animate-in fade-in duration-150">
                <div className="px-2.5 py-1 text-[10px] font-bold text-[#475569] uppercase tracking-wider">
                  Workspaces
                </div>
                {[
                  { name: "Personal Research", logo: "/brand/ws_personal.png" },
                  { name: "University Lab", logo: "/brand/ws_academic.png" },
                  { name: "Editorial Desk", logo: "/brand/ws_editorial.png" },
                ].map(({ name, logo }) => (
                  <button
                    key={name}
                    onClick={() => {
                      setCurrentWorkspace(name);
                      setShowWorkspaceMenu(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left hover:bg-[#EEF2FF] hover:text-[#3B49DF] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-md border border-[#D5E1F2] bg-white p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
                        <img src={logo} alt={name} className="w-full h-full object-contain" />
                      </div>
                      <span className="font-medium text-[#0B1E3B]">{name}</span>
                    </div>
                    {currentWorkspace === name && <Check size={13} className="text-[#3B49DF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: METERING, DEVELOPER ACCESS, AND PROFILE */}
        <div className="flex items-center gap-3 md:gap-4">
          
          {/* Real-time Usage Meter */}
          <div className="hidden md:flex flex-col items-end gap-1 text-right">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[#475569]">
              <span>Monthly Words:</span>
              <span className="font-mono font-bold text-[#0B1E3B]">
                {wordsUsed.toLocaleString()} / {wordsLimit.toLocaleString()}
              </span>
            </div>
            <div className="w-32 h-1.5 bg-[#EEF2F6] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  usagePercent > 85 ? "bg-amber-500" : "bg-[#3B49DF]"
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>

          {/* Upgrade Plan Button */}
          <button
            onClick={onOpenPricing}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-[#0F172A] border border-[#CBD5E1] hover:border-[#0052CC] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-2xs"
          >
            <Sparkles size={13} className="text-[#0052CC]" />
            <span>Upgrade</span>
          </button>

          {/* Developer API Trigger */}
          <button
            onClick={onOpenApiKeys}
            title="Developer API & Keys"
            className="hidden sm:flex items-center gap-1.5 bg-white hover:bg-slate-50 text-[#0F172A] border border-[#CBD5E1] hover:border-[#0052CC] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
          >
            <Code2 size={14} className="text-[#0052CC]" />
            <span>API</span>
          </button>

          {/* User Profile Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl border border-[#CBD5E1] hover:border-[#0052CC] bg-white transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-[#0F172A] text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                FF
              </div>
              <ChevronDown size={13} className="text-[#64748B]" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-[#CBD5E1] rounded-2xl shadow-xl p-2 text-xs z-50 animate-in fade-in duration-150">
                <div className="px-3 py-2 border-b border-[#E2E8F0]">
                  <div className="font-bold text-[#0F172A]">Flavius Farca</div>
                  <div className="text-[11px] text-[#64748B] truncate">developer@textscan.ai</div>
                  <div className="mt-1.5 inline-flex items-center gap-1 bg-[#F0F7FF] text-[#0052CC] font-semibold text-[10px] px-2 py-0.5 rounded-md">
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
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-[#EEF2FF] hover:text-[#3B49DF] text-[#0B1E3B] font-medium transition-colors cursor-pointer"
                  >
                    <CreditCard size={14} />
                    <span>Manage Subscription</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenApiKeys();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-[#EEF2FF] hover:text-[#3B49DF] text-[#0B1E3B] font-medium transition-colors cursor-pointer"
                  >
                    <KeyRound size={14} />
                    <span>API Keys &amp; Webhooks</span>
                  </button>
                  <button
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-gray-50 text-[#0B1E3B] font-medium transition-colors cursor-pointer"
                  >
                    <Settings size={14} />
                    <span>Workspace Settings</span>
                  </button>
                </div>

                <div className="pt-1 border-t border-[#EEF2F6]">
                  <button
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-red-50 text-red-600 font-medium transition-colors cursor-pointer"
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
