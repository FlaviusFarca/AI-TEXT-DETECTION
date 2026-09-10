"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Globe,
  User as UserIcon,
  LogOut,
  CreditCard,
  KeyRound,
  ChevronDown,
  Zap,
  Code2,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../hooks/useAuth";
import { useQuota } from "../../context/QuotaContext";
import { apiClient } from "../../services/api";
import { ASSET_PATHS } from "../../utils/assets";

interface SaaSTopNavbarProps {
  onOpenPricing: () => void;
  onOpenApiKeys: () => void;
  onOpenAuth: () => void;
  onNavigateHome?: () => void;
}

export function SaaSTopNavbar({
  onOpenPricing,
  onOpenApiKeys,
  onOpenAuth,
  onNavigateHome,
}: SaaSTopNavbarProps) {
  const { language, setLanguage, t } = useLanguage();
  const { user, isAuthenticated, logout, refreshUsage } = useAuth();
  const { quotaVersion } = useQuota();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showPlatformMenu, setShowPlatformMenu] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const platformRef = useRef<HTMLDivElement>(null);

  const [guestUsage, setGuestUsage] = useState<{ words_used: number; words_limit: number } | null>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
      if (platformRef.current && !platformRef.current.contains(e.target as Node)) {
        setShowPlatformMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      apiClient
        .get<{ words_used: number; words_limit: number }>("/api/saas/usage")
        .then((res) => {
          if (res.data && typeof res.data.words_used === "number") {
            setGuestUsage({
              words_used: res.data.words_used,
              words_limit: res.data.words_limit || 1500,
            });
          }
        })
        .catch(() => {});
    } else {
      refreshUsage();
    }
  }, [isAuthenticated, quotaVersion, refreshUsage]);

  const wordsUsed = user?.words_used ?? (guestUsage?.words_used ?? 0);
  const wordsLimit = user?.words_limit ?? (guestUsage?.words_limit ?? 1500);
  const currentPlan = user?.plan ?? (isAuthenticated ? "Free Starter" : "Guest Free Tier");

  const initials = user?.full_name
    ? user.full_name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : "G";

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-black/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
        {/* LEFT: BRAND */}
        <button
          type="button"
          onClick={onNavigateHome}
          className="flex items-center gap-2.5 select-none cursor-pointer group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-xl"
          title="Go to Write / Paste text"
        >
          <div className="w-8 h-8 rounded-lg bg-[#F3E8FF] border border-purple-200/80 p-1 flex items-center justify-center shrink-0 shadow-xs group-hover:bg-[#E9D5FF] transition-colors">
            <Image
              src={ASSET_PATHS.icon}
              alt="TextScan Logo"
              width={22}
              height={22}
              className="w-full h-full object-contain mix-blend-multiply"
            />
          </div>
          <div className="font-display font-bold text-base tracking-tight leading-none text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
            TextScan
          </div>
        </button>

        {/* RIGHT: ACTIONS, LANGUAGE & PROFILE */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Language Switcher Button (i18n) */}
          <button
            onClick={() => setLanguage(language === "en" ? "ro" : "en")}
            title={`Switch to ${language === "en" ? "Română" : "English"}`}
            aria-label="Toggle language"
            className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/90 px-2.5 py-1.5 rounded-lg text-xs font-semibold font-mono transition-colors cursor-pointer shadow-2xs"
          >
            <Globe size={13} className="text-slate-500" />
            <span>{language.toUpperCase()}</span>
          </button>

          {/* Unified Platform Dropdown: Plans & API (Degreves the header) */}
          <div ref={platformRef} className="relative">
            <button
              onClick={() => setShowPlatformMenu(!showPlatformMenu)}
              aria-label="Platform Resources and Plans"
              aria-expanded={showPlatformMenu}
              className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 hover:border-slate-300 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <span>Platform</span>
              <ChevronDown
                size={12}
                className={`text-slate-400 transition-transform duration-150 ${
                  showPlatformMenu ? "rotate-180" : ""
                }`}
              />
            </button>

            {showPlatformMenu && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-1.5 text-xs z-50 animate-in fade-in zoom-in-95 duration-150">
                <button
                  onClick={() => {
                    setShowPlatformMenu(false);
                    onOpenPricing();
                  }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-xl text-left hover:bg-slate-50 text-slate-800 font-medium transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/60 shadow-2xs">
                    <Zap size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors flex items-center justify-between">
                      <span>{t("saas.pricing")}</span>
                      <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200/60 font-mono px-1.5 py-0.2 rounded">
                        Pro
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      Quota upgrades &amp; higher limits
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setShowPlatformMenu(false);
                    onOpenApiKeys();
                  }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-xl text-left hover:bg-slate-50 text-slate-800 font-medium transition-colors cursor-pointer group mt-0.5"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-200/60 shadow-2xs">
                    <Code2 size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors flex items-center justify-between">
                      <span>Developer API</span>
                      <span className="text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 font-mono px-1.5 py-0.2 rounded">
                        REST
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      API tokens &amp; automated pipelines
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          {/* User Profile or Sign In Trigger */}
          {isAuthenticated ? (
            <div ref={profileRef} className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                aria-label="User profile menu"
                aria-expanded={showProfileMenu}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg border border-slate-200/90 hover:border-slate-300 bg-white transition-colors cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <div className="w-6 h-6 rounded-md bg-[#0F172A] text-white flex items-center justify-center font-bold text-[10px]">
                  {initials}
                </div>
                <ChevronDown size={12} className="text-[#64748B]" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-1.5 text-xs z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <div className="font-bold text-[#0F172A]">{user?.full_name}</div>
                    <div className="text-[11px] text-[#64748B] truncate">{user?.email}</div>
                    <div className="mt-1.5 inline-flex items-center gap-1 bg-slate-100 text-slate-700 font-medium text-[10px] px-2 py-0.5 rounded-md border border-slate-200/80">
                      <Zap size={10} className="text-amber-500" />
                      {currentPlan}
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="text-slate-500 font-medium">Monthly Word Meter</span>
                        <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                          {wordsUsed.toLocaleString()} / {wordsLimit.toLocaleString()}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-[#4F46E5] h-full rounded-full transition-all duration-300"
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
                      <span>Subscription Quotas</span>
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
                  </div>

                  <div className="pt-1 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-rose-50 text-rose-600 font-medium transition-colors cursor-pointer"
                    >
                      <LogOut size={14} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-[0_2px_8px_rgba(79,70,229,0.25)] border border-[#4338CA]"
            >
              <UserIcon size={13} />
              <span>{t("auth.sign_in")}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
