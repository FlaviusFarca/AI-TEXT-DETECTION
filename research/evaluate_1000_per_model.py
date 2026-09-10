import sys
import os
import re
import math
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score, roc_auc_score, precision_score, recall_score, f1_score

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  EVALUARE MODEL STILOMETRIC PE 1,000 EXEMPLE / MODEL")
print("==================================================")

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RAID_PATH = os.path.join(BASE_DIR, "raid_dataset.csv")

if not os.path.exists(RAID_PATH):
    print(f"[-] EROARE: Fișierul '{RAID_PATH}' nu există!")
    sys.exit(1)

df_raid = pd.read_csv(RAID_PATH)
print(f"[+] S-au încărcat {len(df_raid):,} de exemple din RAID Benchmark.")

models = ['human', 'llama-chat', 'mpt', 'mpt-chat', 'mistral', 'gpt2', 'mistral-chat']
SAMPLES_PER_MODEL = 1000

sampled_dfs = []
for m in models:
    sub = df_raid[df_raid['model'] == m]
    if len(sub) >= SAMPLES_PER_MODEL:
        sampled_dfs.append(sub.sample(n=SAMPLES_PER_MODEL, random_state=42))
    else:
        print(f"[!] Atenție: Modelul {m} are doar {len(sub)} exemple.")
        sampled_dfs.append(sub)

df_eval = pd.concat(sampled_dfs, ignore_index=True)
print(f"[+] Eșantion total extras: {len(df_eval):,} exemple ({SAMPLES_PER_MODEL} per model).")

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

print("\n[+] Calculare caracteristici lingvistice pentru cele 7,000 de texte...")
records = []
for idx, row in df_eval.iterrows():
    m = compute_text_metrics(row['text'])
    if m:
        m['target'] = row['label'] # 0 = Uman, 1 = AI
        m['model_name'] = row['model']
        records.append(m)

df_features = pd.DataFrame(records)
features = ['num_words', 'avg_word_len', 'words_per_sentence', 'ttr', 'rttr', 'flesch_score', 'ari_score', 'formal_pct', 'punct_density']

# Echilibrare la nivel de clasă binară (Human vs AI)
# 1,000 Human vs 1,000 AI eșantionat uniform din cele 6 modele AI (câte ~167 per model)
df_human_all = df_features[df_features['target'] == 0]
df_ai_all = df_features[df_features['target'] == 1]

# Antrenăm pe 80% din date și evaluăm pe 1000 per model sau evaluare directă per model
X = df_features[features]
y = df_features['target']

# Folosim Stratified K-Fold / Train-Test Split cu sample weighting sau evaluare cross-model
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=42, stratify=df_features['model_name'])

print(f"[+] Antrenare Random Forest pe {len(X_train):,} exemple...")
clf = RandomForestClassifier(n_estimators=150, max_depth=10, random_state=42, class_weight='balanced')
clf.fit(X_train, y_train)

# Evaluare pe întregul set de 7,000 exemple (sau pe setul de test)
df_features['pred'] = clf.predict(X)
df_features['prob_ai'] = clf.predict_proba(X)[:, 1]

print("\n==================================================")
print("📊 1. REZULTATE COMPARATIVE PE FIECARE MODEL (1,000 EXEMPLE FIECARE)")
print("==================================================")

model_stats = []
for m_name in models:
    subset = df_features[df_features['model_name'] == m_name]
    true_label = subset['target'].iloc[0]
    preds = subset['pred']
    probs = subset['prob_ai']
    
    if true_label == 0:
        # Pentru Human: Acuratețe = True Negative Rate (cât % a fost clasificat ca Uman)
        acc = (preds == 0).mean() * 100
        correct_count = (preds == 0).sum()
    else:
        # Pentru AI: Acuratețe = True Positive Rate / Recall AI (cât % a fost detectat ca AI)
        acc = (preds == 1).mean() * 100
        correct_count = (preds == 1).sum()
        
    avg_ai_prob = probs.mean() * 100
    avg_words = subset['num_words'].mean()
    avg_ttr = subset['ttr'].mean()
    avg_flesch = subset['flesch_score'].mean()
    avg_wps = subset['words_per_sentence'].mean()
    
    model_stats.append({
        "Model": m_name,
        "Tip": "Uman" if true_label == 0 else "AI",
        "Total Exemple": len(subset),
        "Clasificate Corect": correct_count,
        "Acuratețe Detecție (%)": round(acc, 2),
        "Probabilitate Medie AI (%)": round(avg_ai_prob, 2),
        "Lungime Medie (Cuvinte)": round(avg_words, 1),
        "Cuvinte / Propoziție": round(avg_wps, 1),
        "TTR": round(avg_ttr, 3),
        "Flesch Citibilitate": round(avg_flesch, 1)
    })

res_summary_df = pd.DataFrame(model_stats)
print(res_summary_df.to_string(index=False))

print("\n==================================================")
print("📊 2. METRICI GLOBALE PE CELE 7,000 DE EXEMPLE")
print("==================================================")
global_acc = accuracy_score(df_features['target'], df_features['pred'])
global_auc = roc_auc_score(df_features['target'], df_features['prob_ai'])
print(f"Acuratețe Globală   : {global_acc*100:.2f}%")
print(f"Scor Global ROC-AUC : {global_auc:.4f}")
print("\nRaport detaliat de clasificare (Global):")
print(classification_report(df_features['target'], df_features['pred'], target_names=['Human', 'AI']))

print("\n==================================================")
print("📊 3. IMPORTANȚA CARACTERISTICILOR LINGVISTICE")
print("==================================================")
importances = pd.Series(clf.feature_importances_, index=features).sort_values(ascending=False)
for feat, imp in importances.items():
    print(f"  • {feat:20s}: {imp*100:.2f}%")
