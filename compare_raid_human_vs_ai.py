import sys
import os
import re
import pandas as pd
from datasets import load_dataset

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  ANALIZĂ STILOMETRICĂ: UMAN RAID vs. AI PROMPT SCURT")
print("==================================================")

def compute_metrics(text):
    words = re.findall(r'\b\w+\b', text)
    wc = len(words)
    if wc == 0:
        return {"wc": 0, "avg_len": 0, "ttr": 0, "formal_pct": 0, "informal_count": 0}
    
    avg_len = sum(len(w) for w in words) / wc
    ttr = len(set(w.lower() for w in words)) / wc
    formal_words = [w for w in words if re.search(r'(tion|ment|ity|ance|ence|ive|al|ized)$', w.lower())]
    formal_pct = (len(formal_words) / wc) * 100
    
    informal_words = [w for w in words if w.lower() in ['gonna', 'wanna', 'u', 'r', 'lol', 'im', 'cant', 'dont', 'yeah', 'cool', 'stuff', 'guys', 'kinda']]
    
    return {
        "wc": wc,
        "avg_len": round(avg_len, 2),
        "ttr": round(ttr, 2),
        "formal_pct": round(formal_pct, 1),
        "informal_count": len(informal_words)
    }

# 1. Încărcăm răspunsurile AI scurte (forțate prin prompt)
ai_prompt_df = pd.read_csv("parallel_ai_demo_dataset_new.csv")
ai_prompt_metrics = [compute_metrics(t) for t in ai_prompt_df['answer']]
ai_prompt_res = pd.DataFrame(ai_prompt_metrics)
ai_prompt_res['category'] = "AI (Prompt Scurt 10-50 w)"

# 2. Încărcăm texte umane reale din RAID Benchmark (split train)
print("[+] Se încarcă 1.000 de texte umane reale din RAID Benchmark...")
ds = load_dataset("liamdugan/raid", split="train", streaming=True)

human_metrics = []
ai_unconstrained_metrics = []

h_count = 0
ai_count = 0
MAX_SAMPLES = 1000

for item in ds:
    model = item.get("model", "").lower()
    text = item.get("generation", "") or item.get("text", "")
    
    if model == "human" and h_count < MAX_SAMPLES:
        m = compute_metrics(text)
        m['category'] = "Uman Real (RAID Benchmark)"
        human_metrics.append(m)
        h_count += 1
    elif model != "human" and ai_count < MAX_SAMPLES:
        m = compute_metrics(text)
        m['category'] = "AI Unconstrained (RAID Benchmark)"
        ai_unconstrained_metrics.append(m)
        ai_count += 1
        
    if h_count >= MAX_SAMPLES and ai_count >= MAX_SAMPLES:
        break

human_res = pd.DataFrame(human_metrics)
ai_unconstrained_res = pd.DataFrame(ai_unconstrained_metrics)

all_combined = pd.concat([ai_prompt_res, human_res, ai_unconstrained_res])

print("\n==================================================")
print("📊 COMPARAȚIE MĂSURATĂ (RAID BENCHMARK vs AI PROMPT SCURT)")
print("==================================================")

summary = all_combined.groupby("category")[["avg_len", "ttr", "formal_pct", "informal_count"]].mean()
print(summary.round(2).to_string())

print("\n--------------------------------------------------")
print("1. Lungimea medie a cuvântului (avg_len):")
print(f"   - Uman Real (RAID): {human_res['avg_len'].mean():.2f} caractere/cuvânt")
print(f"   - AI Prompt Scurt: {ai_prompt_res['avg_len'].mean():.2f} caractere/cuvânt")

print("2. Frecvența vocabularului formal/complex (formal_pct):")
print(f"   - Uman Real (RAID): {human_res['formal_pct'].mean():.2f}%")
print(f"   - AI Prompt Scurt: {ai_prompt_res['formal_pct'].mean():.2f}%")
print("--------------------------------------------------")
