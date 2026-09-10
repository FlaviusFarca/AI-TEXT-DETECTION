import sys
import os
import re
import math
import pandas as pd
import numpy as np

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  ANALIZĂ STILOMETRICĂ ȘI LINGVISTICĂ HC3 DATASET")
print("==================================================")

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CSV_PATH = os.path.join(BASE_DIR, "hc3_dataset.csv")

if not os.path.exists(CSV_PATH):
    print(f"[-] EROARE: Fișierul '{CSV_PATH}' nu există!")
    sys.exit(1)

print("[+] Încărcare dataset HC3 din local...")
df = pd.read_csv(CSV_PATH)
print(f"[+] S-au încărcat {len(df):,} de înregistrări.")

def count_syllables(word):
    """Calculează numărul aproximativ de silabe dintr-un cuvânt englezesc."""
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

    # Curățare și tokenizare
    sentences = [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]
    num_sentences = max(1, len(sentences))
    
    words = re.findall(r'\b\w+\b', text)
    num_words = len(words)
    if num_words == 0:
        return None

    num_chars = sum(len(w) for w in words)
    
    # 1. Metrici de lungime
    avg_word_len = num_chars / num_words
    words_per_sentence = num_words / num_sentences
    
    # 2. Diversitate Lexicală (Type-Token Ratio)
    unique_words = set(w.lower() for w in words)
    num_unique = len(unique_words)
    ttr = num_unique / num_words
    rttr = num_unique / math.sqrt(num_words) # Root TTR (mai stabil la lungimi diferite)
    
    # 3. Indice de citibilitate (Flesch Reading Ease & ARI)
    total_syllables = sum(count_syllables(w) for w in words)
    syllables_per_word = total_syllables / num_words
    
    # Flesch Reading Ease: (Scor mai mare = mai ușor de citit; <50 = academic/complex)
    flesch_score = 206.835 - (1.015 * words_per_sentence) - (84.6 * syllables_per_word)
    flesch_score = max(0, min(100, flesch_score)) # Clamped 0-100
    
    # Automated Readability Index (ARI): nivel de clasă școlară (grade level)
    ari_score = (4.71 * (num_chars / num_words)) + (0.5 * (num_words / num_sentences)) - 21.43
    ari_score = max(1, ari_score)

    # 4. Formabilitate și punctuație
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

print("\n[+] Calculare metrici lingvistice pe toate înregistrările HC3...")

results = []
# Procesăm un eșantion reprezentativ sau întreg dataset-ul
sample_df = df.dropna(subset=['text'])

for idx, row in sample_df.iterrows():
    m = compute_text_metrics(row['text'])
    if m:
        m['label'] = "Human" if row['label'] == 0 else "ChatGPT (AI)"
        m['domain'] = row.get('domain', 'unknown')
        results.append(m)

res_df = pd.DataFrame(results)

print("\n==================================================")
print("📊 1. REZUMAT COMPARATIV GENERAL (HUMAN vs ChatGPT)")
print("==================================================")

summary = res_df.groupby('label')[
    ['num_words', 'avg_word_len', 'words_per_sentence', 'ttr', 'rttr', 'flesch_score', 'ari_score', 'formal_pct', 'punct_density']
].mean()

# Formatare mai citibilă
summary.columns = [
    'Lungime Medie (Cuvinte)', 'Caractere / Cuvânt', 'Cuvinte / Propoziție',
    'TTR (Diversitate Lexicală)', 'Root TTR', 'Indice Flesch (Citibilitate)',
    'Nivel Clasă (ARI)', 'Vocabular Formal (%)', 'Densitate Punctuație (%)'
]

print(summary.round(2).to_string())

print("\n==================================================")
print("📊 2. MEDIANA ȘI DEVIAȚIA STANDARD (DISTRIBUȚIE)")
print("==================================================")

med_summary = res_df.groupby('label')[['num_words', 'ttr', 'flesch_score', 'ari_score']].median()
med_summary.columns = ['Mediana Cuvinte', 'Mediana TTR', 'Mediana Flesch', 'Mediana ARI']
print(med_summary.round(2).to_string())

print("\n==================================================")
print("📊 3. ANALIZĂ PE DOMENII DE PROVENIENȚĂ (TOP DOMAIN-URI)")
print("==================================================")
top_domains = res_df['domain'].value_counts().head(5).index
domain_summary = res_df[res_df['domain'].isin(top_domains)].groupby(['domain', 'label'])[['num_words', 'ttr', 'flesch_score']].mean()
print(domain_summary.round(2).to_string())

# Salvare raport CSV
res_df.to_csv("hc3_linguistic_analysis_report.csv", index=False, encoding="utf-8-sig")
print("\n✅ Raportul lingvistic detaliat a fost salvat în 'hc3_linguistic_analysis_report.csv'!")
