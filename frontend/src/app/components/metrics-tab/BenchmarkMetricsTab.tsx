import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";
import { RAID_BENCHMARK_ROWS, F1_BAR_CHART_DATA } from "../../constants/benchmarkData";

export function BenchmarkMetricsTab() {
  return (
    <div
      role="tabpanel"
      id="panel-metrics"
      aria-labelledby="tab-metrics"
      className="max-w-4xl mx-auto space-y-6"
    >
      <div>
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1E3B] tracking-tight">Empirical Benchmark Evaluations</h3>
        <p className="text-[13px] text-[#475569] font-normal mt-1 leading-relaxed">
          Evaluated across 11 LLM generator families against the standardized RAID (Robust AI Detection) benchmark and HC3 (Human ChatGPT Comparison Corpus).
        </p>
      </div>

      {/* GENERALIZATION TABLE */}
      <div className="bg-white border border-[#D5E1F2] rounded-2xl p-6 shadow-xs space-y-4">
        <h4 className="font-display text-base font-bold text-[#0B1E3B] tracking-tight">Model Evolution &amp; Generalization</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F5] font-mono text-[10.5px] text-[#64748B] uppercase tracking-[0.12em] font-medium">
              <tr>
                <th className="p-3">Model</th>
                <th className="p-3">In-domain Accuracy</th>
                <th className="p-3">Cross-model Accuracy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F5] text-[#0B1E3B]">
              <tr className="hover:bg-slate-50 transition-colors">
                <td className="p-3 font-semibold">RoBERTa v1 (ChatGPT only)</td>
                <td className="p-3 font-mono">99.91%</td>
                <td className="p-3 font-mono text-[#DC2626]">25.96%</td>
              </tr>
              <tr className="hover:bg-slate-50 transition-colors">
                <td className="p-3 font-semibold">RoBERTa v2 (Multi-model)</td>
                <td className="p-3 font-mono">99.62%</td>
                <td className="p-3 font-mono text-[#16A34A] font-bold">88.49% (+62.53%)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* F1-SCORE BAR CHART */}
      <div className="bg-white border border-[#D5E1F2] rounded-2xl p-6 shadow-xs space-y-4">
        <div>
          <h4 className="font-display text-base font-bold text-[#0B1E3B] tracking-tight">
            RoBERTa v2: F1-Score by AI Generator
          </h4>
          <p className="text-[12px] text-[#64748B] mt-0.5 font-normal">
            RAID benchmark — higher is better. Color indicates performance tier.
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={F1_BAR_CHART_DATA}
              margin={{ top: 0, right: 54, left: 60, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F5" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} stroke="#64748B" fontSize={11} tickLine={false} unit="%" />
              <YAxis type="category" dataKey="name" stroke="#475569" fontSize={11} tickLine={false} width={72} />
              <RechartsTooltip
                formatter={(value: any) => [`${Number(value).toFixed(2)}%`, "F1-Score"]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D5E1F2",
                  borderRadius: "10px",
                  fontSize: "12px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                }}
              />
              <Bar dataKey="f1" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                <LabelList
                  dataKey="f1"
                  position="right"
                  formatter={(val: any) => `${Number(val).toFixed(1)}%`}
                  style={{ fill: "#64748B", fontSize: 10, fontFamily: "monospace", fontWeight: 600 }}
                />
                {F1_BAR_CHART_DATA.map((item, idx) => (
                  <Cell
                    key={idx}
                    fill={item.f1 >= 90 ? "#10B981" : item.f1 >= 60 ? "#F59E0B" : "#EF4444"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center gap-5 text-[11px] text-[#475569] pt-1">
          {[
            { color: "#10B981", label: "F1 \u2265 90% (High)" },
            { color: "#F59E0B", label: "F1 60\u201390% (Medium)" },
            { color: "#EF4444", label: "F1 < 60% (Low)" },
          ].map(({ color, label }) => (
            <span key={label} className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* RAID TABLE */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
        <div>
          <h4 className="font-display text-sm font-bold text-[#0F172A]">RoBERTa v2: RAID Benchmark Validation</h4>
          <p className="text-xs text-[#475569] mt-0.5">
            Externally validated across 11 AI generators on the standardized RAID benchmark.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8FAFC] border-b border-slate-200/80 text-[#475569] font-bold">
              <tr>
                <th className="p-2.5">AI Generator</th>
                <th className="p-2.5">Accuracy</th>
                <th className="p-2.5">Precision</th>
                <th className="p-2.5">Recall</th>
                <th className="p-2.5">F1-Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[#0F172A]">
              {RAID_BENCHMARK_ROWS.map((row) => (
                <tr key={row.name} className="hover:bg-slate-50 transition-colors">
                  <td className="p-2.5 font-sans font-semibold text-[#0F172A]">{row.name}</td>
                  <td className="p-2.5">{row.acc}</td>
                  <td className="p-2.5">{row.prec}</td>
                  <td className="p-2.5">{row.rec}</td>
                  <td className="p-2.5 font-bold text-[#0B2C6B]">{row.f1}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
