import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Lock, Trash2, EyeOff } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Protection — TextScan",
  description: "TextScan data retention, verification record storage, cookies, and privacy practices.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#0F172A] font-sans pb-20">
      {/* Top Navbar Header */}
      <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-black/[0.06] shadow-2xs">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Return to TextScan Studio</span>
          </Link>
          <span className="font-mono text-[11px] text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
            GDPR Art. 13 Compliant
          </span>
        </div>
      </header>

      {/* Main Content Article */}
      <main className="max-w-4xl mx-auto px-6 pt-10 space-y-8">
        <div className="border-b border-slate-200/80 pb-6">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200 mb-3">
            <ShieldCheck size={13} />
            <span>Data Minimization &amp; Transparency</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Privacy Policy &amp; Data Protection
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            Last Updated: September 2026 · Effective Date: September 2026
          </p>
        </div>

        {/* Core Principles Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#4F46E5]">
              <EyeOff size={16} />
            </div>
            <h2 className="text-sm font-bold text-slate-900">Minimal Persistence</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Full raw documents are not stored in the <code>full_text</code> column by default. Authenticated history saves a 120-character preview, and single-text scans persist sentence segments to power shared <code>/verify</code> attribution pages.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <Lock size={16} />
            </div>
            <h2 className="text-sm font-bold text-slate-900">SHA-256 Verification</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Every scan is indexed by its SHA-256 digest alongside verdicts, probabilities, and sentence attribution records so verification links can be audited independently.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
              <Trash2 size={16} />
            </div>
            <h2 className="text-sm font-bold text-slate-900">Right to Erasure</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Users maintain full control over account credentials, API keys, and temporary history. Full data erasure is supported at any time.
            </p>
          </div>
        </div>

        {/* Detailed Sections */}
        <section className="space-y-6 text-sm text-slate-700 leading-relaxed bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">1. Information We Process &amp; Store</h2>
            <p>
              When evaluating documents through TextScan Studio or the API, input text is tokenized and scored by the RoBERTa models and linguistic analyzer. The raw <code>full_text</code> field is left empty by default. For authenticated accounts, scan history stores a 120-character snippet, scores, and SHA-256 hash; single-text detections also store sentence-level attribution segments (<code>segments_json</code>) so public <code>/verify/&#123;hash&#125;</code> links can display highlighted sentences. Batch uploads store only metadata and hashes (no sentence segments). Authenticated users can delete individual scans or clear their entire scan history at any time.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-900">2. Cookies and Security Tokens</h2>
            <p>
              TextScan uses strictly necessary <code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded">httpOnly</code> cookies for user authentication (<code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded">access_token</code>) and cross-site request forgery prevention (<code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded">csrf_token</code>). We do not deploy third-party advertising trackers, cross-site profiling cookies, or data-broker pixels.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-900">3. Rate Limiting and Telemetry</h2>
            <p>
              To protect the infrastructure against denial-of-service and volumetric abuse, client IP addresses are hashed and monitored using in-memory and Redis sliding-window limiters. IP entries expire automatically after 24 hours.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-900">4. Contact &amp; Data Protection Inquiries</h2>
            <p>
              For questions regarding algorithmic calibration, forensic audits, or GDPR data requests, contact our compliance officer at <a href="mailto:privacy@textscan.ai" className="text-[#4F46E5] font-medium underline">privacy@textscan.ai</a>.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
