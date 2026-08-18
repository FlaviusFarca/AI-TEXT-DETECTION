export interface GeneratorBenchmarkRow {
  name: string;
  acc: string;
  prec: string;
  rec: string;
  f1: string;
}

export interface F1ChartData {
  name: string;
  f1: number;
}

export const RAID_BENCHMARK_ROWS: GeneratorBenchmarkRow[] = [
  { name: "ChatGPT",      acc: "99.20%", prec: "98.62%", rec: "99.80%", f1: "99.20%" },
  { name: "Llama-chat",   acc: "99.00%", prec: "98.61%", rec: "99.40%", f1: "99.00%" },
  { name: "GPT-3",        acc: "98.70%", prec: "98.60%", rec: "98.80%", f1: "98.70%" },
  { name: "Mistral-chat", acc: "96.90%", prec: "98.55%", rec: "95.20%", f1: "96.85%" },
  { name: "Cohere-chat",  acc: "96.80%", prec: "98.55%", rec: "95.00%", f1: "96.74%" },
  { name: "GPT-4",        acc: "96.10%", prec: "98.53%", rec: "93.60%", f1: "96.00%" },
  { name: "MPT-chat",     acc: "93.70%", prec: "98.45%", rec: "88.80%", f1: "93.38%" },
  { name: "Cohere",       acc: "90.00%", prec: "98.31%", rec: "81.40%", f1: "89.06%" },
  { name: "GPT-2",        acc: "86.40%", prec: "98.15%", rec: "74.20%", f1: "84.51%" },
  { name: "MPT",          acc: "42.00%", prec: "97.46%", rec: "25.20%", f1: "40.06%" },
  { name: "Mistral",      acc: "39.80%", prec: "97.35%", rec: "23.80%", f1: "38.28%" },
];

export const F1_BAR_CHART_DATA: F1ChartData[] = [
  { name: "ChatGPT", f1: 99.20 },
  { name: "Llama-chat", f1: 99.00 },
  { name: "GPT-3", f1: 98.70 },
  { name: "Mistral-chat", f1: 96.85 },
  { name: "Cohere-chat", f1: 96.74 },
  { name: "GPT-4", f1: 96.00 },
  { name: "MPT-chat", f1: 93.38 },
  { name: "Cohere", f1: 89.06 },
  { name: "GPT-2", f1: 84.51 },
  { name: "MPT", f1: 40.06 },
  { name: "Mistral", f1: 38.28 },
];
