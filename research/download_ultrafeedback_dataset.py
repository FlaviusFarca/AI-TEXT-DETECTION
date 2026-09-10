import sys
import os
import pandas as pd
from datasets import load_dataset

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  DESCARCARE DATASET ULTRAFEEDBACK (LLM RESPONSES)")
print("==================================================")

OUTPUT_CSV = "ultrafeedback_dataset.csv"
OUTPUT_PARQUET = "ultrafeedback_dataset.parquet"
MAX_PROMPTS = 5000  # Pachet reprezentativ de 5,000 de prompturi multi-model

try:
    print("\n[+] Se descarcă dataset-ul 'openbmb/UltraFeedback' de pe HuggingFace...")
    ds = load_dataset("openbmb/UltraFeedback", split="train", streaming=True)

    records = []
    print(f"[+] Extragere perechi Question-Answer pentru până la {MAX_PROMPTS} prompturi...")

    for i, item in enumerate(ds):
        instruction = item.get("instruction", "")
        models = item.get("models", [])
        completions = item.get("completions", [])
        source = item.get("source", "UltraFeedback")

        if not instruction or not completions:
            continue

        for idx, comp in enumerate(completions):
            model_name = models[idx] if idx < len(models) else "LLM"
            response_text = comp.get("response", "") if isinstance(comp, dict) else str(comp)
            
            if response_text and response_text.strip():
                text_clean = response_text.strip()
                records.append({
                    "id": len(records) + 1,
                    "question": instruction,
                    "answer": text_clean,
                    "model": model_name,
                    "domain": source,
                    "word_count": len(text_clean.split())
                })

        if (i + 1) % 1000 == 0:
            print(f"  -> Procesat {i + 1} de prompturi ({len(records)} perechi Q&A extrase)...")

        if i + 1 >= MAX_PROMPTS:
            break

    df = pd.DataFrame(records)

    print("\n[+] Salvare fișiere în folderul local...")
    
    # Salvare CSV
    df.to_csv(OUTPUT_CSV, index=False, encoding="utf-8-sig")
    print(f"✅ Fișier CSV salvat cu succes: {os.path.abspath(OUTPUT_CSV)}")

    # Salvare Parquet
    try:
        df.to_parquet(OUTPUT_PARQUET, index=False)
        print(f"✅ Fișier Parquet salvat cu succes: {os.path.abspath(OUTPUT_PARQUET)}")
    except Exception:
        pass

    print(f"\n📊 Total perechi Question-Answer descărcate: {len(df)}")
    print(f"📊 Modele unice în dataset: {df['model'].nunique()}")

except Exception as e:
    print(f"[-] Eroare la descărcarea dataset-ului UltraFeedback: {e}")
