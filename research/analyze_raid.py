import sys
import os
import pandas as pd
from datasets import load_dataset

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  ANALIZA COMPARATIVA: HUMAN vs AI (RAID BENCHMARK)")
print("==================================================")

try:
    print("\n[+] Incarcare dataset 'liamdugan/raid' (split='train') de pe HuggingFace (streaming mode)...")
    ds = load_dataset("liamdugan/raid", split="train", streaming=True)
    
    samples = []
    MAX_SAMPLES = 10000
    
    print(f"[+] Colectare {MAX_SAMPLES} exemple (Umane si AI) pentru analiza comparativa...")
    for i, item in enumerate(ds):
        text = item.get("generation", "") or item.get("text", "")
        model = item.get("model", "unknown")
        domain = item.get("domain", "unknown")
        attack = item.get("attack", "none")
        
        # In RAID, model == 'human' reprezinta textele umane
        is_human = (model.lower() == "human")
        
        words = len(text.split())
        samples.append({
            "model": model,
            "is_human": "Human" if is_human else "AI",
            "domain": domain,
            "attack": attack,
            "word_count": words,
            "text": text[:150] + ("..." if len(text) > 150 else "")
        })
        
        if (i + 1) % 2000 == 0:
            print(f"  -> Procesat {i+1} exemple...")
            
        if i + 1 >= MAX_SAMPLES:
            break

    df = pd.DataFrame(samples)
    
    # Categorisire pe intervale de lungime
    bins = [-1, 20, 50, 80, 150, 300, 10000]
    labels = ['< 20 words', '20-50 words', '50-80 words', '80-150 words', '150-300 words', '> 300 words']
    df['length_bucket'] = pd.cut(df['word_count'], bins=bins, labels=labels)

    human_df = df[df['is_human'] == "Human"]
    ai_df = df[df['is_human'] == "AI"]

    print("\n==================================================")
    print("  1. STATISTICI COMPARATIVE LUNGIME")
    print("==================================================")
    print(f"Total esantioane analizate: {len(df)}")
    print(f"  -> Texte Umane (Human): {len(human_df)}")
    print(f"  -> Texte AI: {len(ai_df)}")
    
    print("\n--- STATISTICI UMANE ---")
    if len(human_df) > 0:
        print(f"  Lungime medie: {human_df['word_count'].mean():.2f} cuvinte")
        print(f"  Mediana lungime: {human_df['word_count'].median():.2f} cuvinte")
        print(f"  Min / Max: {human_df['word_count'].min()} / {human_df['word_count'].max()} cuvinte")
        print(f"  Texte scurte (< 80 cuvinte): {(human_df['word_count'] < 80).sum()} ({(human_df['word_count'] < 80).mean()*100:.2f}%)")
    else:
        print("  (Nu s-au gasit texte cu eticheta 'human' in primele esantioane)")

    print("\n--- STATISTICI AI ---")
    if len(ai_df) > 0:
        print(f"  Lungime medie: {ai_df['word_count'].mean():.2f} cuvinte")
        print(f"  Mediana lungime: {ai_df['word_count'].median():.2f} cuvinte")
        print(f"  Min / Max: {ai_df['word_count'].min()} / {ai_df['word_count'].max()} cuvinte")
        print(f"  Texte scurte (< 80 cuvinte): {(ai_df['word_count'] < 80).sum()} ({(ai_df['word_count'] < 80).mean()*100:.2f}%)")

    print("\n==================================================")
    print("  2. DISTRIBUTIE PARALELA PE BUCKETS (PROCENTAJ)")
    print("==================================================")
    
    pivot = pd.crosstab(df['length_bucket'], df['is_human'], normalize='columns') * 100
    print(pivot.round(2).to_string())

    # Salvare raport comparativ
    df.to_csv("raid_full_comparative_analysis.csv", index=False, encoding="utf-8-sig")
    print(f"\n[+] Raportul comparativ complet a fost salvat in 'raid_full_comparative_analysis.csv'!")

except Exception as e:
    print(f"[-] Eroare la descarcarea/analiza dataset-ului RAID: {e}")
