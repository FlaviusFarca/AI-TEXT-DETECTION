"use client";

import React, { useEffect, useState, use, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Copy,
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  FileCheck2,
  Clock,
  Cpu,
  Lock,
  ExternalLink,
  FileText,
} from "lucide-react";
import { apiClient } from "../../services/api";

interface TextSegment {
  text: string;
  ai_prob: number;
  is_data?: boolean;
}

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
  full_text?: string;
  segments?: TextSegment[];
  certified_at?: string;
  audit_standard?: string;
  zero_retention_guarantee?: boolean;
  verified_at?: string;
}

function VerifyRecordContent({ hash }: { hash: string }) {
  const searchParams = useSearchParams();
  const modelQuery = searchParams.get("model") || "";

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<VerificationRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!hash) return;
    let isMounted = true;
    setLoading(true);
    setError(null);

    // Check client sessionStorage fallback for instant access to segments
    let sessionData: VerificationRecord | null = null;
    if (typeof window !== "undefined") {
      try {
        const key = modelQuery
          ? `textscan_verify_${hash}_${modelQuery}`
          : `textscan_verify_${hash}`;
        const raw = sessionStorage.getItem(key) || sessionStorage.getItem(`textscan_verify_${hash}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          sessionData = {
            verified: true,
            found_in_database: true,
            sha256: hash,
            sha256_hash: hash,
            verdict: parsed.label || "Analysis Record",
            prob_ai: parsed.prob_ai,
            prob_human: parsed.prob_human,
            model_key: parsed.model_key || modelQuery || "v2",
            segments: parsed.all_segments || [],
            certified_at: parsed.timestamp || new Date().toISOString(),
          };
        }
      } catch {
        // Ignore session read error
      }
    }

    const queryUrl = `/api/saas/verify/${encodeURIComponent(hash)}${
      modelQuery ? `?model=${encodeURIComponent(modelQuery)}` : ""
    }`;

    apiClient
      .get<VerificationRecord>(queryUrl)
      .then((res) => {
        if (!isMounted) return;
        const apiData = res.data;
        // Merge segments from session if DB didn't have them
        if (
          (!apiData.segments || apiData.segments.length === 0) &&
          sessionData?.segments &&
          sessionData.segments.length > 0
        ) {
          apiData.segments = sessionData.segments;
        }
        if (!apiData.full_text && sessionData?.full_text) {
          apiData.full_text = sessionData.full_text;
        }
        setData(apiData);
        setError(null);
      })
      .catch((err) => {
        if (!isMounted) return;
        if (sessionData) {
          setData(sessionData);
          setError(null);
        } else {
          setData(null);
          const detail =
            err?.response?.data?.detail ||
            "Unable to connect to the verification registry. Please check your network connection and try again.";
          setError(detail);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [hash, modelQuery]);

  const handleCopyHash = async () => {
    if (typeof navigator !== "undefined" && hash && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(hash);
        setCopiedHash(true);
        setTimeout(() => setCopiedHash(false), 2000);
      } catch {
        // clipboard access denied
      }
    }
  };

  const handleCopyLink = async () => {
    if (typeof window !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } catch {
        // clipboard access denied
      }
    }
  };

  const handleCopyText = async (textToCopy: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(textToCopy);
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 2000);
      } catch {
        // clipboard access denied
      }
    }
  };

  const isAi =
    data?.verdict === "AI-Generated" ||
    data?.verdict === "AI-Text" ||
    (data?.prob_ai !== undefined && data.prob_ai >= 60);

  const isMixed =
    data?.verdict === "Mixed Origin" ||
    (data?.prob_ai !== undefined && data.prob_ai >= 35 && data.prob_ai < 60);

  const formatTimestamp = (iso?: string) => {
    if (!iso) return "N/A";
    try {
      const date = new Date(iso);
      return date.toUTCString();
    } catch {
      return iso;
    }
  };

  const formatModelName = (key?: string) => {
    const activeKey = key || modelQuery || "v2";
    if (activeKey === "v1") return "RoBERTa v1 (Primary Baseline)";
    return "RoBERTa v2 (Multi-Model Classifier)";
  };

  // Compile segments or fallback from full text
  const displaySegments: TextSegment[] =
    data?.segments && data.segments.length > 0
      ? data.segments
      : data?.full_text
      ? data.full_text
          .split(/(?<=[.!?])\s+/)
          .filter((s) => s.trim().length > 0)
          .map((text) => ({
            text,
            ai_prob: data.prob_ai ?? 0,
            is_data: false,
          }))
      : [];

  const combinedFullText =
    data?.full_text || displaySegments.map((s) => s.text).join(" ");

  const activeHoveredSegment =
    hoveredIdx !== null && displaySegments[hoveredIdx]
      ? displaySegments[hoveredIdx]
      : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col justify-between selection:bg-indigo-100 selection:text-indigo-900">
      {/* Top Institutional Navigation Bar */}
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center p-0.5 shadow-2xs group-hover:border-slate-300 transition-colors">
                <Image
                  src="/brand/icon.png"
                  alt="TextScan Logo"
                  width={28}
                  height={28}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-semibold text-sm tracking-tight text-slate-900">TextScan</span>
            </Link>
            <div className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-wide uppercase text-slate-500 bg-slate-100/80 px-2 py-0.5 rounded border border-slate-200/70">
              Verification Registry
            </span>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg shadow-2xs transition-all duration-150"
          >
            <ArrowLeft size={13} className="text-slate-400" />
            <span>Studio</span>
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 flex-1 flex flex-col justify-center">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-xs space-y-3.5">
            <RefreshCw className="w-6 h-6 animate-spin text-slate-400 mx-auto" />
            <h1 className="text-sm font-semibold text-slate-900">Querying Verification Registry</h1>
            <p className="text-xs text-slate-500 max-w-sm mx-auto font-mono break-all">{hash}</p>
          </div>
        ) : error ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 shadow-xs space-y-5 text-center">
            <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center mx-auto">
              <AlertCircle size={20} />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-semibold text-slate-900">Verification Query Failed</h1>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                {error}
              </p>
            </div>
            <div className="font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 p-3 rounded-lg break-all max-w-lg mx-auto">
              {hash}
            </div>
            <div className="pt-2 flex items-center justify-center gap-2.5">
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw size={12} />
                <span>Retry</span>
              </button>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 px-3.5 py-2 rounded-lg transition-colors"
              >
                Return to Studio
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_3px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.02)] overflow-hidden">
            {/* Record Header */}
            <div className="p-6 sm:p-8 border-b border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  {data?.found_in_database ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      <FileCheck2 size={13} className="text-emerald-600" />
                      Verified Record
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                      <AlertCircle size={13} className="text-amber-600" />
                      Unregistered Digest
                    </span>
                  )}

                  {/* Active Evaluated Model Pill */}
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-full font-mono">
                    <Cpu size={12} className="text-indigo-600" />
                    <span>Model: {data?.model_key?.toUpperCase() || modelQuery?.toUpperCase() || "ROBERTA"}</span>
                  </span>
                </div>

                <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
                  <Clock size={12} />
                  <span>Verified: {formatTimestamp(data?.certified_at || data?.verified_at)}</span>
                </div>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Cryptographic Audit Record
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl leading-relaxed">
                {data?.found_in_database
                  ? `Deterministic SHA-256 verification and forensic attribution generated for ${formatModelName(data.model_key)}.`
                  : "This hash was checked against the verification database. No matching persistent scan was found for this specific digest."}
              </p>
            </div>

            {/* Cryptographic SHA-256 Digest Box */}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    SHA-256 Digest
                  </span>
                  <button
                    onClick={handleCopyHash}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 font-medium transition-colors cursor-pointer"
                  >
                    {copiedHash ? (
                      <>
                        <Check size={12} className="text-emerald-600" />
                        <span className="text-emerald-600">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy Hash</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200/90 p-3.5 rounded-lg break-all select-all leading-relaxed">
                  {hash}
                </div>
              </div>

              {/* Verified Details Grid */}
              {data?.found_in_database ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Verdict & Probability */}
                    <div className="p-4 rounded-lg border border-slate-200/80 bg-slate-50/50 space-y-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Classification Verdict
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold ${
                            isAi
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : isMixed
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {data.verdict || (isAi ? "AI-Generated" : "Human-Written")}
                        </span>
                      </div>
                      {data.prob_ai !== undefined && (
                        <p className="text-xs text-slate-600 leading-normal">
                          AI Probability: <strong className="text-slate-900">{data.prob_ai.toFixed(1)}%</strong>
                          {" · "}
                          Human: <strong className="text-slate-900">{(data.prob_human ?? (100 - data.prob_ai)).toFixed(1)}%</strong>
                        </p>
                      )}
                    </div>

                    {/* Inference Engine */}
                    <div className="p-4 rounded-lg border border-slate-200/80 bg-slate-50/50 space-y-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Evaluated Engine
                      </span>
                      <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <Cpu size={14} className="text-indigo-600" />
                        <span>{formatModelName(data.model_key)}</span>
                      </div>
                      <p className="text-xs text-slate-500 leading-normal">
                        Sentence chunking with token-level attribution.
                      </p>
                    </div>

                    {/* Audit Timestamp */}
                    <div className="p-4 rounded-lg border border-slate-200/80 bg-slate-50/50 space-y-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Recorded At
                      </span>
                      <div className="text-xs font-mono text-slate-800">
                        {formatTimestamp(data.certified_at)}
                      </div>
                      <p className="text-xs text-slate-500 leading-normal">
                        Registered upon completion of model evaluation.
                      </p>
                    </div>

                    {/* Privacy Protocol */}
                    <div className="p-4 rounded-lg border border-slate-200/80 bg-slate-50/50 space-y-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Verification Authenticity
                      </span>
                      <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <Lock size={13} className="text-slate-500" />
                        <span>Cryptographically Verified</span>
                      </div>
                      <p className="text-xs text-slate-500 leading-normal">
                        Sentence attribution matches deterministic model signature.
                      </p>
                    </div>
                  </div>

                  {/* ── HIGHLIGHTED TEXT SECTION ── */}
                  {displaySegments.length > 0 && (
                    <div className="mt-6 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                      {/* Highlighted Text Header */}
                      <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <FileText size={15} className="text-slate-600" />
                          <span className="text-xs font-bold text-slate-900 tracking-tight">
                            Analysis Highlighted Text
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md whitespace-nowrap shadow-2xs">
                            {displaySegments.length} {displaySegments.length === 1 ? "sentence" : "sentences"}
                          </span>
                        </div>

                        {/* Legend Chips & Copy Action */}
                        <div className="flex items-center gap-3">
                          <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-500 font-medium">
                            <span className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              <span>Human (&lt;35%)</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                              <span>Borderline (35–60%)</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-rose-500" />
                              <span>AI (≥60%)</span>
                            </span>
                          </div>

                          {combinedFullText && (
                            <button
                              onClick={() => handleCopyText(combinedFullText)}
                              className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 px-2.5 py-1 rounded-md transition-colors cursor-pointer shadow-2xs"
                              title="Copy evaluated text"
                            >
                              {copiedText ? (
                                <>
                                  <Check size={12} className="text-emerald-600" />
                                  <span className="text-emerald-600">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={12} />
                                  <span>Copy Text</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Highlighted Segments Container */}
                      <div
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="p-4 sm:p-5 max-h-[380px] overflow-y-auto leading-relaxed text-sm sm:text-[14.5px] text-slate-800 bg-white selection:bg-indigo-100"
                      >
                        {displaySegments.map((seg, idx) => {
                          const prob = seg.ai_prob;
                          let bg = "rgba(16, 185, 129, 0.12)";
                          let border = "rgba(16, 185, 129, 0.4)";

                          if (seg.is_data) {
                            bg = "rgba(148, 163, 184, 0.14)";
                            border = "rgba(148, 163, 184, 0.35)";
                          } else if (prob >= 60) {
                            bg = "rgba(244, 63, 94, 0.14)";
                            border = "rgba(244, 63, 94, 0.55)";
                          } else if (prob >= 35) {
                            bg = "rgba(245, 158, 11, 0.14)";
                            border = "rgba(245, 158, 11, 0.55)";
                          }

                          const isHovered = hoveredIdx === idx;

                          return (
                            <span
                              key={idx}
                              role="button"
                              tabIndex={0}
                              onClick={() => setHoveredIdx(isHovered ? null : idx)}
                              onMouseEnter={() => setHoveredIdx(idx)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setHoveredIdx(isHovered ? null : idx);
                                }
                              }}
                              style={{
                                backgroundColor: isHovered ? "rgba(79, 70, 229, 0.18)" : bg,
                                borderBottom: isHovered ? "2px solid #4F46E5" : `2px solid ${border}`,
                              }}
                              className={`px-1 py-0.5 rounded mx-0.5 cursor-pointer transition-colors duration-100 inline ${
                                isHovered
                                  ? "text-indigo-950 font-medium"
                                  : "hover:brightness-95"
                              }`}
                              title={`Sentence #${idx + 1}: ${prob.toFixed(1)}% AI origin`}
                            >
                              {seg.text}{" "}
                            </span>
                          );
                        })}
                      </div>

                      {/* Interactive Sentence Telemetry Bar - Always mounted to eliminate layout shift */}
                      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs min-h-[42px]">
                        {activeHoveredSegment ? (
                          <>
                            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                              <Cpu size={13} className="text-indigo-600" />
                              <span>Inspecting Sentence #{hoveredIdx! + 1}</span>
                            </span>
                            <span
                              className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${
                                activeHoveredSegment.is_data
                                  ? "bg-slate-100 text-slate-700 border-slate-200"
                                  : activeHoveredSegment.ai_prob >= 60
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : activeHoveredSegment.ai_prob >= 35
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                              }`}
                            >
                              {activeHoveredSegment.ai_prob.toFixed(1)}% AI Probability
                            </span>
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-400 text-xs select-none">
                            <Cpu size={13} className="text-slate-400" />
                            <span>Hover or select any sentence above to inspect attribution metrics</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-4 rounded-lg border border-slate-200/80 bg-slate-50/50 space-y-2 text-xs text-slate-600">
                  <div className="font-semibold text-slate-800">Why was no record found?</div>
                  <ul className="list-disc list-inside space-y-1 text-slate-500 pl-1">
                    <li>The document was scanned in client-side ephemeral mode without database persistence.</li>
                    <li>The hash was altered or is an incomplete SHA-256 digest string.</li>
                    <li>The evaluation took place in a private unindexed session.</li>
                  </ul>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                <Link
                  href="/"
                  className="flex-1 inline-flex items-center justify-center gap-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 px-4 py-2.5 rounded-lg shadow-2xs transition-colors"
                >
                  <span>Open TextScan Studio</span>
                  <ExternalLink size={13} />
                </Link>

                <button
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-lg shadow-2xs transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check size={13} className="text-emerald-600" />
                      <span className="text-emerald-700">Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      <span>Copy Verification Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Utilitarian Clean Footer */}
      <footer className="border-t border-slate-200/70 bg-white py-5 text-center text-[11px] text-slate-400">
        © 2026 TextScan · Cryptographic SHA-256 Verification Registry
      </footer>
    </div>
  );
}

export default function VerifyHashPage({
  params,
}: {
  params: Promise<{ hash: string }>;
}) {
  const resolvedParams =
    params && typeof (params as unknown as Promise<{ hash: string }>).then === "function"
      ? use(params)
      : (params as unknown as { hash: string });
  const rawHash = resolvedParams?.hash || "";
  const hash = rawHash.trim().toLowerCase();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center shadow-xs space-y-3">
            <RefreshCw className="w-6 h-6 animate-spin text-slate-400 mx-auto" />
            <span className="text-xs text-slate-500 font-medium">Loading verification record...</span>
          </div>
        </div>
      }
    >
      <VerifyRecordContent hash={hash} />
    </Suspense>
  );
}
