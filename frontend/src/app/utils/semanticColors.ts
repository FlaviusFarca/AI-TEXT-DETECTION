// TextScan — Centralized Semantic Verdict Color Tokens

export interface VerdictStyle {
  verdictLabel: string;
  badgeClass: string;
  leftBorderClass: string;
  progressBarClass: string;
  statusColor: "emerald" | "red" | "amber";
}

export function getVerdictStyles(
  label: string,
  probAi: number,
  threshold = 50
): VerdictStyle {
  const isAi = probAi >= threshold;
  const isMixed = label === "Mixed Origin";

  if (isMixed) {
    return {
      verdictLabel: "Mixed Origin",
      badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
      leftBorderClass: "border-l-4 border-l-amber-500",
      progressBarClass: "bg-amber-500",
      statusColor: "amber",
    };
  }

  if (isAi) {
    return {
      verdictLabel: "AI-Generated",
      badgeClass: "bg-red-50 text-red-700 border border-red-200",
      leftBorderClass: "border-l-4 border-l-red-500",
      progressBarClass: "bg-red-500",
      statusColor: "red",
    };
  }

  return {
    verdictLabel: "Human-Written",
    badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    leftBorderClass: "border-l-4 border-l-emerald-500",
    progressBarClass: "bg-emerald-500",
    statusColor: "emerald",
  };
}
