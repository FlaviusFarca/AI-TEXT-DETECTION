import React from "react";
import { TrendingUp } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import type { DetectionResult, TextSegment } from "../../types";

interface EvolutionChartProps {
  activeDisplayResult: DetectionResult | null;
  threshold: number;
}

export function EvolutionChart({ activeDisplayResult, threshold }: EvolutionChartProps) {
  const chartData = (activeDisplayResult?.all_segments || [])
    .filter((s: TextSegment) => !s.is_data)
    .map((s: TextSegment, idx: number) => ({
      name: `Frag ${idx + 1}`,
      ai_prob: Math.round(s.ai_prob * 10) / 10,
    }));

  if (!activeDisplayResult || chartData.length <= 1) {
    return (
      <div className="bg-white border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center space-y-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)]">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-[#4F46E5] flex items-center justify-center mx-auto border border-indigo-100">
          <TrendingUp size={18} />
        </div>
        <div className="font-display text-sm font-bold text-[#0F172A]">
          Single Continuous Fragment
        </div>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The analyzed text was processed as a single document fragment. Progression trajectories display sequential AI probability changes when evaluating multi-paragraph texts.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02),0_4px_16px_rgba(0,0,0,0.03)]">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#0F172A]">
            Fragment-Level AI Probability Progression
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Sequential chunk scores across the document. Spikes indicate localized AI generation.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#4F46E5] inline-block rounded" />
            AI Probability
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-rose-500 inline-block border-t-2 border-dashed border-rose-500" />
            Threshold ({threshold}%)
          </span>
        </div>
      </div>
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
            <XAxis dataKey="name" stroke="#94A3B8" fontSize={10} tickLine={false} />
            <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={10} tickLine={false} unit="%" />
            <ReferenceLine y={threshold} stroke="#f87171" strokeDasharray="4 4" strokeWidth={1.5} />
            <RechartsTooltip
              formatter={(val: any) => [`${Number(val).toFixed(1)}%`, "AI Probability"]}
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E2E8F0",
                borderRadius: "10px",
                fontSize: "12px",
                boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
              }}
            />
            <Line
              type="monotone"
              dataKey="ai_prob"
              stroke="#4F46E5"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#4F46E5", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "#4F46E5" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
