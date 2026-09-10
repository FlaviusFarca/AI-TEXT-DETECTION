import sys
import os
import re
import math
import pandas as pd
import numpy as np

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  ANALIZĂ STILOMETRICĂ GROQ ANSWERS DATASET")
print("==================================================")

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CSV_PATH = os.path.join(BASE_DIR, "groq_answers_clean.csv")

if not os.path.exists(CSV_PATH):
    print(f"[-] EROARE: Fișierul '{CSV_PATH}' nu există!")
    sys.exit(1)

print("[+] Încărcare dataset GROQ din local...")
df = pd.read_csv(CSV_PATH)
print(f"[+] S-au încărcat {len(df):,} de răspunsuri Groq.")
print(f"[+] Modele găsite: {df['model'].unique().tolist()}")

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

results = []
for idx, row in df.iterrows():
    text = row.get('ai_answer', row.get('text', ''))
    m = compute_text_metrics(text)
    if m:
        m['model'] = row.get('model', 'Groq Model')
        results.append(m)

res_df = pd.DataFrame(results)

print("\n==================================================")
print("📊 REZUMAT STILOMETRIC GROQ (DEFALCARE PE MODELE)")
print("==================================================")

summary = res_df.groupby('model')[
    ['num_words', 'avg_word_len', 'words_per_sentence', 'ttr', 'rttr', 'flesch_score', 'ari_score', 'formal_pct', 'punct_density']
].mean()

summary.columns = [
    'Lungime Medie (Cuvinte)', 'Caractere / Cuvânt', 'Cuvinte / Propoziție',
    'TTR (Diversitate Lexicală)', 'Root TTR', 'Indice Flesch (Citibilitate)',
    'Nivel Clasă (ARI)', 'Vocabular Formal (%)', 'Densitate Punctuație (%)'
]

print(summary.round(2).to_string())

res_df.to_csv("groq_linguistic_analysis_report.csv", index=False, encoding="utf-8-sig")
print("\n✅ Raportul lingvistic Groq a fost salvat în 'groq_linguistic_analysis_report.csv'!")
