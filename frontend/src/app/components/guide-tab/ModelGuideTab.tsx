import React, { useState } from "react";
import Image from "next/image";
import { ASSET_PATHS } from "../../utils/assets";
import { useLanguage } from "../../context/LanguageContext";

export function ModelGuideTab() {
  const { t } = useLanguage();
  const [selectedScenario, setSelectedScenario] = useState<string>("academic");

  const scenarios = [
    {
      id: "academic",
      label: "Academic Theses & Essays",
      recommendation: "RoBERTa v2 (Multi-Model)",
      rationale:
        "Combines deep contextual attention across long passages with statistical lexical diversity to detect AI synthesis while preserving academic phrasing integrity.",
    },
    {
      id: "web",
      label: "Web Articles & Blog Posts",
      recommendation: "RoBERTa v2 (Default)",
      rationale:
        "Trained on HC3 ChatGPT plus 5 additional chat/instruct LLMs (Llama 3.1/3.3/4 Scout, gpt-oss-20b/120b), reaching 88.49% accuracy on held-out NVIDIA Nemotron and 88.09% mean accuracy across 10 unseen RAID generators.",
    },
    {
      id: "chatgpt",
      label: "Direct ChatGPT / OpenAI Output",
      recommendation: "RoBERTa v1 (Specialized)",
      rationale:
        "Calibrated specifically against OpenAI HC3 token distributions, delivering 99.91% in-domain sensitivity for ChatGPT 3.5 and 4 generated texts.",
    },
  ];

  return (
    <div
      role="tabpanel"
      id="panel-guide"
      aria-labelledby="tab-guide"
      className="max-w-4xl mx-auto space-y-6"
    >
      {/* HEADER */}
      <div>
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
          {t("guide.title")}
        </h3>
        <p className="text-[13px] text-[#475569] font-normal mt-1 leading-relaxed">
          {t("guide.subtitle")}
        </p>
      </div>


      {/* COMPARATIVE TECHNICAL MATRIX */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)]">
        <div className="p-4 border-b border-slate-100 bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-md overflow-hidden shrink-0 shadow-2xs">
              <Image
                src={ASSET_PATHS.marks.cpu}
                alt="Neural Engine"
                width={20}
                height={20}
                className="w-full h-full object-cover"
              />
            </div>
            <span className="font-mono text-[10.5px] font-medium text-slate-500 uppercase tracking-[0.14em]">
              {t("guide.matrix_title")}
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            RAID &amp; HC3 Benchmarked
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-white border-b border-slate-200/80 font-mono text-[10.5px] text-slate-500 uppercase tracking-[0.12em] font-medium">
              <tr>
                <th className="p-3.5 pl-4">Engine</th>
                <th className="p-3.5">Architecture</th>
                <th className="p-3.5">Training Corpora</th>
                <th className="p-3.5">In-Domain</th>
                <th className="p-3.5">Cross-Model</th>
                <th className="p-3.5">Latency</th>
                <th className="p-3.5 pr-4">Explainability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[#0F172A]">
              <tr className="hover:bg-[#F8FAFC] transition-colors">
                <td className="p-3.5 pl-4 font-bold flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg border border-slate-200 bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                    <Image
                      src={ASSET_PATHS.models.v2}
                      alt="RoBERTa v2"
                      width={32}
                      height={32}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span>RoBERTa v2</span>
                  <span className="text-[10px] font-mono bg-indigo-50 text-[#4F46E5] border border-indigo-100 px-1.5 py-0.5 rounded font-semibold">
                    Default
                  </span>
                </td>
                <td className="p-3.5 font-mono text-[11px]">RoBERTa-base (125M)</td>
                <td className="p-3.5 text-slate-500">HC3 + 5 Groq LLMs (Llama 3.1/3.3/4 Scout, gpt-oss-20b/120b)</td>
                <td className="p-3.5 font-mono font-semibold text-[#4F46E5]">99.62%</td>
                <td className="p-3.5 font-mono font-bold text-[#4F46E5]">88.49%</td>
                <td className="p-3.5 font-mono text-[11px]">~420ms (GPU)</td>
                <td className="p-3.5 text-slate-500">Token-Weighted Attention</td>
              </tr>
              <tr className="hover:bg-[#F8FAFC] transition-colors">
                <td className="p-3.5 pl-4 font-bold flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg border border-slate-200 bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                    <Image
                      src={ASSET_PATHS.models.v1}
                      alt="RoBERTa v1"
                      width={32}
                      height={32}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span>RoBERTa v1</span>
                </td>
                <td className="p-3.5 font-mono text-[11px]">RoBERTa-base (125M)</td>
                <td className="p-3.5 text-slate-500">OpenAI HC3 (ChatGPT 3.5/4 only)</td>
                <td className="p-3.5 font-mono font-semibold text-[#4F46E5]">99.91%</td>
                <td className="p-3.5 font-mono text-[#9F1239] font-semibold">25.96%</td>
                <td className="p-3.5 font-mono text-[11px]">~410ms (GPU)</td>
                <td className="p-3.5 text-slate-500">OpenAI Token Bias</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SCENARIO-BASED SELECTION GUIDE */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-display text-base font-bold text-[#0F172A] tracking-tight">
            {t("guide.scenarios_title")}
          </h4>
          <span className="font-mono text-[11px] text-slate-400">{t("guide.scenarios_subtitle")}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {scenarios.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedScenario(s.id)}
              className={`p-2.5 rounded-xl border text-xs font-semibold transition-all duration-150 text-left cursor-pointer active:scale-[0.98] ${
                selectedScenario === s.id
                  ? "bg-indigo-50/60 border-[#4F46E5] text-[#4F46E5] shadow-2xs"
                  : "bg-[#F8FAFC] border-slate-200/80 text-slate-600 hover:bg-white hover:text-[#0F172A]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {(() => {
          const active = scenarios.find((s) => s.id === selectedScenario) || scenarios[0];
          return (
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#0F172A]">
                  {t("guide.recommended_strategy")}{" "}
                  <span className="text-[#4F46E5] font-mono">{active.recommendation}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-2xl">
                  {active.rationale}
                </p>
              </div>
              <div className="shrink-0 flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-lg text-xs font-semibold">
                <div className="w-4 h-4 rounded-full overflow-hidden shrink-0 shadow-2xs">
                  <Image
                    src={ASSET_PATHS.marks.validated}
                    alt="Validated"
                    width={16}
                    height={16}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span>{t("guide.validated")}</span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* METHODOLOGICAL BOUNDARIES & SAFEGUARDS */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 shadow-xs space-y-3">
        <h4 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2.5">
          <div className="w-5 h-5 rounded-md overflow-hidden shrink-0 shadow-2xs">
            <Image
              src={ASSET_PATHS.marks.guardrails}
              alt="Guardrails Alert"
              width={20}
              height={20}
              className="w-full h-full object-cover"
            />
          </div>
          {t("guide.guardrails_title")}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#475569] pt-1">
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
            <div className="font-bold text-[#0F172A]">Length Threshold (&ge; 80 words)</div>
            <p className="text-[11.5px] leading-relaxed">
              Samples below 80 words lack adequate token entropy. Confidence is automatically downgraded for micro-passages.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
            <div className="font-bold text-[#0F172A]">Structured Data Filter</div>
            <p className="text-[11.5px] leading-relaxed">
              Spreadsheet columns, numeric dumps, and source code are flagged as technical data to avoid synthetic token misattribution.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
            <div className="font-bold text-[#0F172A]">Language Guardrail</div>
            <p className="text-[11.5px] leading-relaxed">
              Automated language detection flags non-English texts to prevent cross-lingual syntax anomalies.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
            <div className="font-bold text-[#0F172A]">Paraphrasing &amp; Evasion</div>
            <p className="text-[11.5px] leading-relaxed">
              Heavy spin-rewriting or multi-hop paraphrasing degrades neural attention. Corroborate with token burstiness and lexical diversity metrics.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
