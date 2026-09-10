import sys
import os
import re
import math
import pandas as pd
import numpy as np
from datasets import load_dataset
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score, roc_auc_score

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  EXTRAGERE & EVALUARE AIGC-TEXT-BANK (DeepSeek / GPT-4o / Llama)")
print("==================================================")

DATASET_ID = "bmbgsj/AIGC-text-bank"
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUTPUT_CSV = os.path.join(BASE_DIR, "aigc_sample_dataset.csv")
TARGET_SAMPLES_PER_CLASS = 1500

extracted_records = []

print(f"[+] Conectare stream 'ai_native'...")
ds_ai = load_dataset(DATASET_ID, "ai_native", streaming=True, split="train")

print(f"[+] Extragere {TARGET_SAMPLES_PER_CLASS} texte AI generate recent...")
ai_count = 0
for item in ds_ai:
    ai_text = item.get('text_ai', '').strip()
    model_name = item.get('model', 'DeepSeek/GPT-4o')
    if ai_text and len(ai_text.split()) >= 30:
        extracted_records.append({
            "text": ai_text,
            "label": 1,
            "source_type": "AI",
            "model": model_name
        })
        ai_count += 1
        if ai_count >= TARGET_SAMPLES_PER_CLASS:
            break

print(f"[+] S-au extras {ai_count} texte AI.")

print(f"[+] Conectare stream 'human'...")
ds_human = load_dataset(DATASET_ID, "human", streaming=True, split="train")

print(f"[+] Extragere {TARGET_SAMPLES_PER_CLASS} texte Umane...")
human_count = 0
for item in ds_human:
    h_text = item.get('text', '').strip()
    if h_text and len(h_text.split()) >= 30:
        extracted_records.append({
            "text": h_text,
            "label": 0,
            "source_type": "Human",
            "model": "Human Author"
        })
        human_count += 1
        if human_count >= TARGET_SAMPLES_PER_CLASS:
            break

print(f"[+] S-au extras {human_count} texte Umane.")

df_aigc = pd.DataFrame(extracted_records)
df_aigc.to_csv(OUTPUT_CSV, index=False, encoding="utf-8-sig")
print(f"\n✅ Dataset-ul salvat local în: '{OUTPUT_CSV}' (Total {len(df_aigc):,} exemple)")

# ── CALCULARE CARACTERISTICI STILOMETRICE ──────────────────────────────────────
print("\n[+] Calculare metrici lingvistice pe AIGC-text-bank...")

def count_syllables(word):
    word = word.lower()
    if len(word) <= 3:
        return 1
    word = re.sub(r'(?:[^laeiouy]|ed|es|e)$', '', word)
    word = re.sub(r'^y', '', word)
    syllables = len(re.findall(r'[aeiouy]{1,2}', word))
    return max(1, syllables)

def compute_text_metrics(text):
    if not isinstance(text, str) or not text.strip():
        return None

    sentences = [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]
    num_sentences = max(1, len(sentences))
    
    words = re.findall(r'\b\w+\b', text)
    num_words = len(words)
    if num_words == 0:
        return None

    num_chars = sum(len(w) for w in words)
    
    avg_word_len = num_chars / num_words
    words_per_sentence = num_words / num_sentences
    
    unique_words = set(w.lower() for w in words)
    num_unique = len(unique_words)
    ttr = num_unique / num_words
    rttr = num_unique / math.sqrt(num_words)
    
    total_syllables = sum(count_syllables(w) for w in words)
    syllables_per_word = total_syllables / num_words
    
    flesch_score = 206.835 - (1.015 * words_per_sentence) - (84.6 * syllables_per_word)
    flesch_score = max(0, min(100, flesch_score))
    
    ari_score = (4.71 * (num_chars / num_words)) + (0.5 * (num_words / num_sentences)) - 21.43
    ari_score = max(1, ari_score)

    formal_suffixes = len([w for w in words if re.search(r'(tion|ment|ity|ance|ence|ive|al|ized)$', w.lower())])
    formal_pct = (formal_suffixes / num_words) * 100
    
    punct_count = len(re.findall(r'[,;:\-"\']', text))
    punct_density = (punct_count / num_words) * 100

    return {
        "num_words": num_words,
        "avg_word_len": avg_word_len,
        "words_per_sentence": words_per_sentence,
        "ttr": ttr,
        "rttr": rttr,
        "flesch_score": flesch_score,
        "ari_score": ari_score,
        "formal_pct": formal_pct,
        "punct_density": punct_density
    }

records = []
for idx, row in df_aigc.iterrows():
    m = compute_text_metrics(row['text'])
    if m:
        m['target'] = row['label']
        m['model'] = row['model']
        records.append(m)

df_feat = pd.DataFrame(records)
features = ['num_words', 'avg_word_len', 'words_per_sentence', 'ttr', 'rttr', 'flesch_score', 'ari_score', 'formal_pct', 'punct_density']

# Medii stilometrice comparate
print("\n==================================================")
print("📊 1. METRICI LINGVISTICE: AIGC MODERN AI vs HUMAN")
print("==================================================")
summary = df_feat.groupby('model')[['num_words', 'words_per_sentence', 'ttr', 'flesch_score', 'ari_score', 'formal_pct']].mean()
summary.columns = ['Cuvinte Medie', 'Cuvinte / Propoziție', 'TTR', 'Flesch Citibilitate', 'ARI Grade', 'Vocabular Formal (%)']
print(summary.round(2).to_string())

# Antrenare clasificare
X = df_feat[features]
y = df_feat['target']

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)

clf = RandomForestClassifier(n_estimators=150, max_depth=10, random_state=42)
clf.fit(X_train, y_train)

y_pred = clf.predict(X_test)
y_prob = clf.predict_proba(X_test)[:, 1]

acc = accuracy_score(y_test, y_pred)
auc = roc_auc_score(y_test, y_prob)

print("\n==================================================")
print("📊 2. ACURATEȚE CLASIFICATOR PE AIGC-TEXT-BANK")
print("==================================================")
print(f"Acuratețe (Accuracy): {acc*100:.2f}%")
print(f"Scor ROC-AUC        : {auc:.4f}")
print("\nRaport detaliat de clasificare:")
print(classification_report(y_test, y_pred, target_names=['Human Author', 'Modern AI']))
