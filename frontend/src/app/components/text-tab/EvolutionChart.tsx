import React from "react";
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
  if (
    !activeDisplayResult ||
    !activeDisplayResult.all_segments ||
    activeDisplayResult.all_segments.length <= 1
  ) {
    return null;
  }

  const chartData = activeDisplayResult.all_segments
    .filter((s: TextSegment) => !s.is_data)
    .map((s: TextSegment, idx: number) => ({
      name: `Frag ${idx + 1}`,
      ai_prob: Math.round(s.ai_prob * 10) / 10,
    }));

  if (chartData.length <= 1) return null;

  return (
    <div className="bg-white border border-[#D5E1F2] rounded-2xl p-6 shadow-xs space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div>
          <div className="font-display text-sm font-bold text-[#0B1E3B]">
            Fragment-Level AI Probability Progression
          </div>
          <p className="text-xs text-[#475569] mt-0.5">
            Sequential chunk scores across the document. Spikes indicate localized AI generation.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-[#475569]">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#3B49DF] inline-block rounded" />
            AI Probability
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-red-400 inline-block border-t-2 border-dashed border-red-400" />
            Threshold ({threshold}%)
          </span>
        </div>
      </div>
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
            <XAxis dataKey="name" stroke="#64748B" fontSize={10} tickLine={false} />
            <YAxis domain={[0, 100]} stroke="#64748B" fontSize={10} tickLine={false} unit="%" />
            <ReferenceLine y={threshold} stroke="#f87171" strokeDasharray="4 4" strokeWidth={1.5} />
            <RechartsTooltip
              formatter={(val: any) => [`${Number(val).toFixed(1)}%`, "AI Probability"]}
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #D5E1F2",
                borderRadius: "10px",
                fontSize: "12px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
              }}
            />
            <Line
              type="monotone"
              dataKey="ai_prob"
              stroke="#3B49DF"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#3B49DF", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "#3B49DF" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
