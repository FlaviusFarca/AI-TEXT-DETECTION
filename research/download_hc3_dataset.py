import sys
import os
import pandas as pd

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  DESCARCARE DATASET HC3 ÎN FOLDERUL LOCAL")
print("==================================================")

OUTPUT_CSV = "hc3_dataset.csv"
OUTPUT_PARQUET = "hc3_dataset.parquet"
HC3_URL = "https://huggingface.co/datasets/Hello-SimpleAI/HC3/resolve/main/all.jsonl"

try:
    print("\n[+] Se descarcă dataset-ul 'Hello-SimpleAI/HC3' (all.jsonl)...")
    raw_df = pd.read_json(HC3_URL, lines=True)
    print(f"[+] Descărcat cu succes {len(raw_df)} perechi de întrebări!")

    records = []
    print("[+] Procesare și structurare răspunsuri Umane vs ChatGPT...")

    for i, row in raw_df.iterrows():
        question = row.get("question", "")
        human_answers = row.get("human_answers", [])
        chatgpt_answers = row.get("chatgpt_answers", [])
        source = row.get("source", "hc3")

        # Adăugăm răspunsurile umane (label = 0)
        if isinstance(human_answers, list):
            for h_ans in human_answers:
                if h_ans and isinstance(h_ans, str) and h_ans.strip():
                    text_str = h_ans.strip()
                    records.append({
                        "id": len(records) + 1,
                        "question": question,
                        "text": text_str,
                        "label": 0,  # Human
                        "model": "Human",
                        "domain": source,
                        "word_count": len(text_str.split())
                    })

        # Adăugăm răspunsurile ChatGPT (label = 1)
        if isinstance(chatgpt_answers, list):
            for c_ans in chatgpt_answers:
                if c_ans and isinstance(c_ans, str) and c_ans.strip():
                    text_str = c_ans.strip()
                    records.append({
                        "id": len(records) + 1,
                        "question": question,
                        "text": text_str,
                        "label": 1,  # AI (ChatGPT)
                        "model": "ChatGPT (GPT-3.5)",
                        "domain": source,
                        "word_count": len(text_str.split())
                    })

    df = pd.DataFrame(records)

    print("\n[+] Salvare fișiere HC3 în folderul local...")
    
    # Salvare CSV
    df.to_csv(OUTPUT_CSV, index=False, encoding="utf-8-sig")
    print(f"✅ Fișier CSV salvat cu succes: {os.path.abspath(OUTPUT_CSV)}")

    # Salvare Parquet
    try:
        df.to_parquet(OUTPUT_PARQUET, index=False)
        print(f"✅ Fișier Parquet salvat cu succes: {os.path.abspath(OUTPUT_PARQUET)}")
    except Exception:
        pass

    print(f"\n📊 Total înregistrări descărcate HC3: {len(df)}")
    print(f"  - Texte Umane: {(df['label'] == 0).sum()}")
    print(f"  - Texte ChatGPT: {(df['label'] == 1).sum()}")

except Exception as e:
    print(f"[-] Eroare la descărcarea dataset-ului HC3: {e}")
