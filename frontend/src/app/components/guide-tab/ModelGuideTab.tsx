import React, { useState } from "react";
import { Cpu, Binary, BarChart3, HelpCircle, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";

export function ModelGuideTab() {
  const [selectedScenario, setSelectedScenario] = useState<string>("academic");

  const scenarios = [
    {
      id: "academic",
      label: "Academic Theses & Essays",
      recommendation: "RoBERTa v2 + Stylometric RF",
      rationale:
        "Combines deep contextual attention across long passages with statistical lexical diversity (TTR/ARI) to eliminate false positives on formal academic vocabulary.",
    },
    {
      id: "web",
      label: "Web Articles & Blog Posts",
      recommendation: "RoBERTa v2 (Default)",
      rationale:
        "Trained across 5 major LLM architectures (Llama, Claude, Mistral, Gemini, GPT), providing 88.49% cross-model generalization without overfitting to a single provider.",
    },
    {
      id: "chatgpt",
      label: "Direct ChatGPT / OpenAI Output",
      recommendation: "RoBERTa v1 (Specialized)",
      rationale:
        "Calibrated specifically against OpenAI HC3 token distributions, delivering 99.91% in-domain sensitivity for ChatGPT 3.5 and 4 generated texts.",
    },
    {
      id: "audit",
      label: "Legal & Regulatory Compliance",
      recommendation: "Stylometric Random Forest",
      rationale:
        "100% white-box explainable heuristic model based on 9 linguistic indices. Provides reproducible mathematical evidence suitable for administrative reviews.",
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
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1E3B] tracking-tight">
          Model Architecture &amp; Benchmark Specifications
        </h3>
        <p className="text-[13px] text-[#475569] font-normal mt-1 leading-relaxed">
          Technical evaluation matrices, training distributions, and statistical boundary conditions for each forensic engine.
        </p>
      </div>

      {/* COMPARATIVE TECHNICAL MATRIX (Eliminating the generic 3-card stack) */}
      <div className="bg-white border border-[#D5E1F2] rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#E2E8F5] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-[#3B49DF]" />
            <span className="font-mono text-[10.5px] font-medium text-[#64748B] uppercase tracking-[0.14em]">
              Forensic Engine Comparative Matrix
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#64748B]">
            RAID &amp; HC3 Benchmarked
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-white border-b border-[#E2E8F5] font-mono text-[10.5px] text-[#64748B] uppercase tracking-[0.12em] font-medium">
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
            <tbody className="divide-y divide-[#E2E8F5] text-[#0B1E3B]">
              <tr className="hover:bg-[#F8FAFC] transition-colors">
                <td className="p-3.5 pl-4 font-bold flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg border border-[#D5E1F2] bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img src="/brand/model_v2.png" alt="RoBERTa v2" className="w-full h-full object-contain" />
                  </div>
                  <span>RoBERTa v2</span>
                  <span className="text-[10px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded">
                    Default
                  </span>
                </td>
                <td className="p-3.5 font-mono text-[11px]">RoBERTa-base (125M)</td>
                <td className="p-3.5 text-[#475569]">5 LLMs (GPT, Llama, Claude, Mistral, Gemini)</td>
                <td className="p-3.5 font-mono font-semibold text-emerald-700">99.62%</td>
                <td className="p-3.5 font-mono font-bold text-emerald-700">88.49%</td>
                <td className="p-3.5 font-mono text-[11px]">~420ms (GPU)</td>
                <td className="p-3.5 text-[#475569]">Token-Weighted Attention</td>
              </tr>
              <tr className="hover:bg-[#F8FAFC] transition-colors">
                <td className="p-3.5 pl-4 font-bold flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg border border-[#D5E1F2] bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img src="/brand/model_v1.png" alt="RoBERTa v1" className="w-full h-full object-contain" />
                  </div>
                  <span>RoBERTa v1</span>
                </td>
                <td className="p-3.5 font-mono text-[11px]">RoBERTa-base (125M)</td>
                <td className="p-3.5 text-[#475569]">OpenAI HC3 (ChatGPT 3.5/4 only)</td>
                <td className="p-3.5 font-mono font-semibold text-emerald-700">99.91%</td>
                <td className="p-3.5 font-mono text-red-600">25.96%</td>
                <td className="p-3.5 font-mono text-[11px]">~410ms (GPU)</td>
                <td className="p-3.5 text-[#475569]">OpenAI Token Bias</td>
              </tr>
              <tr className="hover:bg-[#F8FAFC] transition-colors">
                <td className="p-3.5 pl-4 font-bold flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg border border-[#D5E1F2] bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img src="/brand/model_rf.png" alt="Stylometric RF" className="w-full h-full object-contain" />
                  </div>
                  <span>Stylometric RF</span>
                </td>
                <td className="p-3.5 font-mono text-[11px]">Random Forest (100 Trees)</td>
                <td className="p-3.5 text-[#475569]">9 Empirical Stylometric Indices</td>
                <td className="p-3.5 font-mono font-semibold text-[#0B1E3B]">86.57%</td>
                <td className="p-3.5 font-mono text-[#0B1E3B]">84.10%</td>
                <td className="p-3.5 font-mono text-[11px] text-emerald-700 font-bold">&lt; 15ms (CPU)</td>
                <td className="p-3.5 text-emerald-700 font-semibold">100% White-Box Metric Attribution</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SCENARIO-BASED SELECTION GUIDE */}
      <div className="bg-white border border-[#D5E1F2] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-display text-base font-bold text-[#0B1E3B] tracking-tight">
            Scenario Recommendation Engine
          </h4>
          <span className="font-mono text-[11px] text-[#64748B]">Select your evaluation context</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {scenarios.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedScenario(s.id)}
              className={`p-2.5 rounded-xl border text-xs font-semibold transition-all duration-150 text-left cursor-pointer ${
                selectedScenario === s.id
                  ? "bg-[#EEF2FF] border-[#3B49DF] text-[#3B49DF] shadow-2xs"
                  : "bg-[#F8FAFC] border-[#E2E8F5] text-[#475569] hover:bg-white hover:text-[#0B1E3B]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {(() => {
          const active = scenarios.find((s) => s.id === selectedScenario) || scenarios[0];
          return (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#0B1E3B]">
                  Recommended Strategy:{" "}
                  <span className="text-[#3B49DF] font-mono">{active.recommendation}</span>
                </div>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed max-w-2xl">
                  {active.rationale}
                </p>
              </div>
              <div className="shrink-0 flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-semibold">
                <CheckCircle2 size={14} />
                <span>Empirically Validated</span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* METHODOLOGICAL BOUNDARIES & SAFEGUARDS */}
      <div className="bg-white border border-[#D5E1F2] rounded-2xl p-6 shadow-xs space-y-3">
        <h4 className="font-display text-sm font-bold text-[#0B1E3B] flex items-center gap-2">
          <AlertTriangle size={16} className="text-amber-600" />
          Methodological Guardrails &amp; False-Positive Mitigation
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#475569] pt-1">
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F5] space-y-1">
            <div className="font-bold text-[#0B1E3B]">Length Threshold (&ge; 80 words)</div>
            <p className="text-[11.5px] leading-relaxed">
              Samples below 80 words lack adequate token entropy. Confidence is automatically downgraded for micro-passages.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F5] space-y-1">
            <div className="font-bold text-[#0B1E3B]">Structured Data Filter</div>
            <p className="text-[11.5px] leading-relaxed">
              Spreadsheet columns, numeric dumps, and source code are flagged as technical data to avoid synthetic token misattribution.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F5] space-y-1">
            <div className="font-bold text-[#0B1E3B]">Language Guardrail</div>
            <p className="text-[11.5px] leading-relaxed">
              Automated N-gram language detection flags non-English texts to prevent cross-lingual syntax anomalies.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
