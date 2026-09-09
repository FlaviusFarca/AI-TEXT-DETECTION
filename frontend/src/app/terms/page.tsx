import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service — TextScan",
  description: "Terms and conditions of use for TextScan AI text verification studio and developer APIs.",
};

export default function TermsOfServicePage() {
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
            Legal Terms
          </span>
        </div>
      </header>

      {/* Main Content Article */}
      <main className="max-w-4xl mx-auto px-6 pt-10 space-y-8">
        <div className="border-b border-slate-200/80 pb-6">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 text-[#4F46E5] text-xs font-semibold border border-indigo-200 mb-3">
            <FileText size={13} />
            <span>Terms of Service</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Terms &amp; Conditions of Use
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            Last Updated: September 2026 · Applicable to Studio &amp; API Integrations
          </p>
        </div>

        {/* Detailed Sections */}
        <section className="space-y-6 text-sm text-slate-700 leading-relaxed bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">1. Acceptance of Terms</h2>
            <p>
              By accessing or using TextScan Studio or developer API endpoints, you agree to be bound by these Terms of Service. If you do not agree with any part of these terms, you may not use the services.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-900">2. Permitted Academic and Professional Use</h2>
            <p>
              TextScan is intended for academic integrity verification, journalistic analysis, content moderation, and linguistic research. Users agree not to misuse the service to reverse-engineer models, attempt distributed denial-of-service, or bypass API quota ceilings.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-900">3. Probabilistic Nature of AI Detection</h2>
            <p>
              AI text detection relies on statistical classification, attention-vector clustering, and stylometric heuristics. While TextScan achieves high empirical accuracy on calibrated benchmarks, scores represent probabilistic estimates and should be used as supporting evidence rather than sole definitive determinations in punitive administrative proceedings.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-900">4. Fair Use &amp; API Quotas</h2>
            <p>
              Free accounts and guest sessions are subject to sliding rate limits and daily word quotas. Commercial plans are governed by the word limits associated with each respective tier. Automated batch submissions must adhere to the 20 files per request and 50MB payload ceilings.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-900">5. Limitation of Liability</h2>
            <p>
              TextScan is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. TextScan and its developers disclaim any liability for indirect, incidental, or consequential damages resulting from the use or inability to use the verification output.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
