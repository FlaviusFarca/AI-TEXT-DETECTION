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

  useEffect(() => {
    if (!result || typeof window === "undefined" || !reportHash) return;
    try {
      const payload = JSON.stringify({
        model_key: result.model_key,
        label: result.label,
        prob_ai: result.prob_ai,
        prob_human: result.prob_human,
        all_segments: result.all_segments || [],
        sha256_hash: reportHash,
      });
      if (result.model_key) {
        sessionStorage.setItem(`textscan_verify_${reportHash}_${result.model_key}`, payload);
      }
      sessionStorage.setItem(`textscan_verify_${reportHash}`, payload);
    } catch {
      // Ignore quota restrictions
    }
  }, [result, reportHash]);

  if (!isOpen || !result) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "https://textscan.ai";
  const modelParam = result?.model_key ? `?model=${encodeURIComponent(result.model_key)}` : "";
  const publicUrl = `${origin}/verify/${reportHash}${modelParam}`;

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

        {/* Header with Verification Mark */}
        <div className="flex items-start sm:items-center gap-4 mb-5 pr-10">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl border border-slate-200 bg-white p-1.5 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
            <Image src={ASSET_PATHS.verificationSeal} alt="Verification Mark" width={64} height={64} className="w-full h-full object-contain" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">Share Verification Record</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Public verification link backed by SHA-256 cryptographic digest.
            </p>
          </div>
        </div>

        {/* Verification Summary Card */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 mb-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-500">Verdict</span>
            <span
              className={`font-semibold px-2 py-0.5 rounded ${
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
            <span className="font-medium text-slate-500">Model Architecture</span>
            <span className="font-mono text-slate-800 font-medium">
              {result.model_key === "v1"
                ? "RoBERTa v1"
                : "RoBERTa v2 (Multi-Model)"}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/80">
            <span className="font-medium text-slate-500">SHA-256 Digest</span>
            <span className="font-mono text-[11px] text-slate-800 truncate max-w-[180px] sm:max-w-[200px]">
              {reportHash}
            </span>
          </div>
        </div>

        {/* Public Share Link Bar */}
        <div className="space-y-1.5 mb-5">
          <label className="text-xs font-semibold text-slate-700">Public Verification URL</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={publicUrl}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono text-xs text-slate-900 select-all focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <button
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? "Copied" : "Copy Link"}</span>
            </button>
          </div>
        </div>

        {/* Privacy Note */}
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 flex items-start gap-2.5 text-xs">
          <ShieldCheck size={15} className="text-emerald-600 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-semibold text-slate-800">Privacy Guarantee:</span>{" "}
            This verification link displays only the statistical verdict and cryptographic hash. Original document text is never stored or shared.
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
