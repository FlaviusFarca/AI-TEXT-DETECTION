import sys
import os
import pandas as pd
from datasets import load_dataset

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  DESCARCARE BENCHMARK RAID ÎN FOLDERUL LOCAL")
print("==================================================")

OUTPUT_CSV = "raid_dataset.csv"
OUTPUT_PARQUET = "raid_dataset.parquet"
MAX_SAMPLES = 25000  # Pachet reprezentativ și curat de 25,000 de exemple din RAID

try:
    print(f"\n[+] Se descarcă dataset-ul 'liamdugan/raid' de pe HuggingFace (până la {MAX_SAMPLES} exemple)...")
    ds = load_dataset("liamdugan/raid", split="train", streaming=True)

    records = []
    for i, item in enumerate(ds):
        text = item.get("generation", "") or item.get("text", "")
        model = item.get("model", "unknown")
        domain = item.get("domain", "unknown")
        attack = item.get("attack", "none")
        title = item.get("title", "")
        
        words = len(text.split()) if text else 0
        is_ai = 0 if model.lower() == "human" else 1

        records.append({
            "id": i + 1,
            "text": text,
            "label": is_ai,  # 0 = Human, 1 = AI
            "model": model,
            "domain": domain,
            "attack": attack,
            "word_count": words
        })

        if (i + 1) % 5000 == 0:
            print(f"  -> Descărcat și extras {i + 1} de exemple...")

        if i + 1 >= MAX_SAMPLES:
            break

    df = pd.DataFrame(records)

    print("\n[+] Salvare fișiere în folderul local...")
    
    # Salvare CSV
    df.to_csv(OUTPUT_CSV, index=False, encoding="utf-8-sig")
    print(f"✅ Fișier CSV salvat cu succes: {os.path.abspath(OUTPUT_CSV)}")

    # Încercare salvare Parquet (dacă pyarrow/fastparquet există)
    try:
        df.to_parquet(OUTPUT_PARQUET, index=False)
        print(f"✅ Fișier Parquet salvat cu succes: {os.path.abspath(OUTPUT_PARQUET)}")
    except Exception:
        pass

    print(f"\n📊 Total înregistrări descărcate: {len(df)}")
    print(f"  - Texte Umane: {(df['label'] == 0).sum()}")
    print(f"  - Texte AI: {(df['label'] == 1).sum()}")

except Exception as e:
    print(f"[-] Eroare la descărcarea dataset-ului RAID: {e}")
