"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { X, Copy, Check, ShieldCheck } from "lucide-react";
import type { DetectionResult } from "../../types";
import { ASSET_PATHS } from "../../utils/assets";
import { useFocusTrap } from "../../hooks/useFocusTrap";

interface ShareReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: DetectionResult | null;
  onToast?: (msg: string, type: "success" | "error" | "info") => void;
}

export function ShareReportModal({
  isOpen,
  onClose,
  result,
  onToast,
}: ShareReportModalProps) {
  const [copied, setCopied] = useState(false);
  const [computedHash, setComputedHash] = useState<string>("");
  const modalRef = useFocusTrap(isOpen, onClose);

  // Use genuine SHA-256 hash or deterministic crypto.subtle digest fallback
  useEffect(() => {
    if (!result) {
      setComputedHash("");
      return;
    }
    if (result.sha256_hash) {
      setComputedHash(result.sha256_hash);
      return;
    }
    const content = `${result.model_key}:${result.label}:${result.prob_ai}:${result.num_chunks || 0}:${result.all_segments?.length || 0}`;
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    if (typeof window !== "undefined" && window.crypto?.subtle?.digest) {
      window.crypto.subtle
        .digest("SHA-256", data)
        .then((buf) => {
          const hashArray = Array.from(new Uint8Array(buf));
          const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
          setComputedHash(hashHex);
        })
        .catch(() => {
          setComputedHash(`digest_${result.model_key}_${Math.round(result.prob_ai * 100)}`);
        });
    } else {
      setComputedHash(`digest_${result.model_key}_${Math.round(result.prob_ai * 100)}`);
    }
  }, [result]);

  const reportHash = result?.sha256_hash || computedHash;

  if (!isOpen || !result) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "https://textscan.ai";
  const publicUrl = `${origin}/verify/${reportHash}`;

  const handleCopy = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(publicUrl);
        setCopied(true);
        if (onToast) onToast("Public verification URL copied.", "success");
        setTimeout(() => setCopied(false), 2000);
      } else {
        if (onToast) onToast("Clipboard access unavailable in this environment.", "error");
      }
    } catch {
      if (onToast) onToast("Failed to copy verification URL: permission denied.", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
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
        aria-labelledby="share-modal-title"
        className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-8 z-10 overflow-y-auto max-h-[92vh] my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X size={20} />
        </button>

        {/* Header with Custom Forensic Verification Seal */}
        <div className="flex items-start sm:items-center gap-4 mb-5 pr-10">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-slate-200 bg-white p-1.5 flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
            <Image src={ASSET_PATHS.verificationSeal} alt="Verification Seal" width={80} height={80} className="w-full h-full object-contain" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] leading-tight">Share Forensic Verification</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Provide verifiable cryptographic proof to universities, editors, or clients.
            </p>
          </div>
        </div>

        {/* Verification Summary Card */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 mb-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">Verdict</span>
            <span
              className={`font-bold px-2 py-0.5 rounded-md ${
                result.label === "AI-Generated"
                  ? "bg-red-50 text-red-700 border border-red-200"
                  : result.label === "Human-Written"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              {result.label} ({result.prob_ai.toFixed(1)}% AI)
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">Forensic Engine</span>
            <span className="font-mono text-[#0F172A] font-medium">
              {result.model_key === "v2"
                ? "RoBERTa v2 (Multi-model)"
                : result.model_key === "v1"
                ? "RoBERTa v1"
                : "Stylometric RF"}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
            <span className="font-semibold text-slate-600">SHA-256 Audit Digest</span>
            <span className="font-mono text-[11px] text-[#0F172A] truncate max-w-[180px] sm:max-w-[200px]">
              {reportHash}
            </span>
          </div>
        </div>

        {/* Public Share Link Bar */}
        <div className="space-y-2 mb-6">
          <label className="text-xs font-bold text-[#0F172A]">Public Verification URL</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={publicUrl}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900 select-all focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-xs whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? "Copied" : "Copy Link"}</span>
            </button>
          </div>
        </div>

        {/* Zero Data Retention Certification Badge */}
        <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-emerald-950 flex items-start gap-2.5 text-xs">
          <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-bold text-emerald-900">Zero Data Retention Certified:</span>{" "}
            This verification link exposes solely the statistical verdict and cryptographic hash. Your raw document content is never hosted, logged, or shared.
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
