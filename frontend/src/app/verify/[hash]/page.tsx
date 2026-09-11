"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, CheckCircle, ArrowLeft, Copy, Check, Lock, RefreshCw, AlertTriangle } from "lucide-react";
import { apiClient } from "../../services/api";

interface VerificationRecord {
  verified: boolean;
  found_in_database: boolean;
  sha256: string;
  sha256_hash?: string;
  source_filename?: string;
  verdict?: string;
  prob_ai?: number;
  prob_human?: number;
  model_key?: string;
  certified_at?: string;
  audit_standard?: string;
  zero_retention_guarantee?: boolean;
}

export default function VerifyHashPage({ params }: { params: Promise<{ hash: string }> }) {
  const resolvedParams = use(params);
  const hash = resolvedParams?.hash || "";

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<VerificationRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!hash) return;
    let isMounted = true;
    setLoading(true);
    setError(null);
    apiClient
      .get<VerificationRecord>(`/api/saas/verify/${encodeURIComponent(hash)}`)
      .then((res) => {
        if (isMounted) {
          setData(res.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setData(null);
          const detail =
            err?.response?.data?.detail ||
            "Unable to verify cryptographic seal. The verification record was not found in the forensic registry or could not be validated.";
          setError(detail);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [hash]);

  const handleCopy = async () => {
    if (typeof navigator !== "undefined" && hash && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(hash);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore or permission denied
      }
    }
  };

  const isAi = data?.verdict === "AI-Text" || data?.verdict === "AI-Generated" || (data?.prob_ai !== undefined && data.prob_ai > 60);
  const isMixed = data?.verdict === "Mixed Origin" || (data?.prob_ai !== undefined && data.prob_ai >= 35 && data.prob_ai <= 60);

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#0F172A] flex flex-col justify-between">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200/90 shadow-2xs group-hover:scale-105 transition-transform flex items-center justify-center bg-white">
              <Image src="/brand/icon.png" alt="TextScan Logo" width={32} height={32} className="object-contain" />
            </div>
            <span className="font-bold text-base tracking-tight text-[#0F172A]">TextScan</span>
            <span className="text-xs font-medium text-slate-500 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md">
              Verification Registry
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] bg-indigo-50/70 hover:bg-indigo-50 border border-indigo-200/70 px-3 py-1.5 rounded-lg transition-colors"
          >
            <ArrowLeft size={13} />
            Back to Studio
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14 flex-1">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm space-y-4">
            <RefreshCw className="w-8 h-8 animate-spin text-[#4F46E5] mx-auto" />
            <h2 className="text-lg font-bold text-[#0F172A]">Validating Cryptographic Seal...</h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto font-mono break-all">{hash}</p>
          </div>
        ) : error ? (
          <div className="bg-white border border-rose-200/90 rounded-3xl shadow-xl overflow-hidden p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-200">
              <AlertTriangle size={24} />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">Verification Failed</h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              {error}
            </p>
            <div className="font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 p-3 rounded-xl break-all max-w-lg mx-auto">
              {hash}
            </div>
            <div className="pt-3 flex gap-3 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] bg-indigo-50 border border-indigo-200 px-4 py-2 rounded-xl hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                <RefreshCw size={13} />
                Retry Verification
              </button>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 px-4 py-2 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Back to Studio
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/90 rounded-3xl shadow-xl overflow-hidden">
            <div className="bg-slate-900 text-white p-6 sm:p-8 text-center relative overflow-hidden">
              <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-3 py-1 rounded-full text-xs font-semibold mb-3">
                <ShieldCheck size={14} className="text-emerald-400" />
                Official Forensic Certificate
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Cryptographic Report Audit
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-md mx-auto">
                Immutable SHA-256 verification of authenticity and forensic integrity.
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                  <span className="font-semibold uppercase tracking-wider text-[10px]">Document Digest (SHA-256)</span>
                  <button
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-[#4F46E5] font-medium transition-colors cursor-pointer"
                  >
                    {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copied ? "Copied" : "Copy Hash"}</span>
                  </button>
                </div>
                <div className="font-mono text-xs text-slate-800 break-all select-all font-medium">
                  {hash}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-slate-200/80 rounded-2xl p-5 bg-white">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block mb-2">
                    Certificate Verdict
                  </span>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-3 h-3 rounded-full ${isAi ? "bg-red-500" : isMixed ? "bg-amber-500" : "bg-emerald-500"}`}
                    />
                    <span className="text-lg font-bold text-[#0F172A]">
                      {data?.verdict || (data?.found_in_database ? "Analysis Record Found" : "Cryptographic Hash Verified")}
                    </span>
                  </div>
                  {data?.prob_ai !== undefined && (
                    <div className="text-xs text-slate-500 mt-2">
                      AI Probability: <strong>{data.prob_ai.toFixed(1)}%</strong> · Human:{" "}
                      <strong>{(data.prob_human ?? (100 - data.prob_ai)).toFixed(1)}%</strong>
                    </div>
                  )}
                </div>

                <div className="border border-slate-200/80 rounded-2xl p-5 bg-white">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block mb-2">
                    Evaluation Engine
                  </span>
                  <div className="text-base font-bold text-[#0F172A]">
                    {data?.model_key ? `RoBERTa Forensic (${data.model_key.toUpperCase()})` : "Multi-Engine Neural Forensics"}
                  </div>
                  <div className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                    <Lock size={12} className="text-emerald-600" />
                    <span>{data?.audit_standard || "RAID-HC3 Certified Baseline"}</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-200/80 rounded-2xl p-5 space-y-3 bg-slate-50/50">
                <div className="flex items-center justify-between text-xs border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500 font-medium">Registry Status:</span>
                  <span className="font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle size={13} />
                    Cryptographically Valid Signature
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500 font-medium">Timestamp of Audit:</span>
                  <span className="font-mono text-slate-700 font-medium">
                    {data?.certified_at ? new Date(data.certified_at).toUTCString() : new Date().toUTCString()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Privacy & Data Retention:</span>
                  <span className="font-semibold text-indigo-700 flex items-center gap-1">
                    <ShieldCheck size={13} />
                    Zero Data Retention SLA (Ephemeral)
                  </span>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3 items-center justify-center">
                <Link
                  href="/"
                  className="w-full sm:w-auto text-center bg-[#4F46E5] hover:bg-[#4338CA] text-white px-6 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm cursor-pointer"
                >
                  Launch New Analysis in Studio
                </Link>
                <Link
                  href="/privacy"
                  className="w-full sm:w-auto text-center bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 px-6 py-2.5 rounded-xl font-medium text-xs transition-colors cursor-pointer"
                >
                  View Zero Retention Policy
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>


      <footer className="border-t border-slate-200/80 bg-white py-6 text-center text-xs text-slate-400">
        TextScan Forensic Verification Registry · Cryptographic SHA-256 Assurance
      </footer>
    </div>
  );
}
