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
print("  EVALUARE MODEL STILOMETRIC PE RAID BENCHMARK")
print("==================================================")

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RAID_PATH = os.path.join(BASE_DIR, "raid_dataset.csv")

if not os.path.exists(RAID_PATH):
    print(f"[-] EROARE: Fișierul '{RAID_PATH}' nu există!")
    sys.exit(1)

print("[+] Încărcare dataset RAID...")
df_raid = pd.read_csv(RAID_PATH)
print(f"[+] S-au încărcat {len(df_raid):,} de exemple din RAID Benchmark.")
print(f"[+] Distribuție clase: Uman = {(df_raid['label']==0).sum():,}, AI = {(df_raid['label']==1).sum():,}")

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

print("\n[+] Extras caracteristicile lingvistice pentru exemplele RAID...")

# Pentru performanță și echilibrare clase, luăm toate cele 2,259 texte umane și 2,259 texte AI din RAID
df_human = df_raid[df_raid['label'] == 0]
df_ai = df_raid[df_raid['label'] == 1].sample(n=len(df_human), random_state=42)

df_balanced = pd.concat([df_human, df_ai], ignore_index=True)

metrics_list = []
for idx, row in df_balanced.iterrows():
    m = compute_text_metrics(row['text'])
    if m:
        m['target'] = row['label']
        m['model_name'] = row['model']
        metrics_list.append(m)

df_feat = pd.DataFrame(metrics_list)
features = ['num_words', 'avg_word_len', 'words_per_sentence', 'ttr', 'rttr', 'flesch_score', 'ari_score', 'formal_pct', 'punct_density']

X = df_feat[features]
y = df_feat['target']

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

print(f"[+] Set antrenare: {len(X_train):,} exemple, Set testare: {len(X_test):,} exemple.")

clf = RandomForestClassifier(n_estimators=150, max_depth=10, random_state=42)
clf.fit(X_train, y_train)

y_pred = clf.predict(X_test)
y_prob = clf.predict_proba(X_test)[:, 1]

acc = accuracy_score(y_test, y_pred)
auc = roc_auc_score(y_test, y_prob)

print("\n==================================================")
print("📊 1. REZULTATE GENERALIZATE PE RAID BENCHMARK")
print("==================================================")
print(f"Acuratețe (Accuracy): {acc*100:.2f}%")
print(f"Scor ROC-AUC        : {auc:.4f}")
print("\nRaport detaliat de clasificare:")
print(classification_report(y_test, y_pred, target_names=['Human', 'AI']))

print("\n==================================================")
print("📊 2. PERFORMANȚĂ DEFALCATĂ PE MODELE AI DIN RAID")
print("==================================================")

test_df = df_feat.iloc[y_test.index].copy()
test_df['y_pred'] = y_pred

per_model_results = []
for model_name, group in test_df.groupby('model_name'):
    if len(group) > 5:
        m_acc = accuracy_score(group['target'], group['y_pred'])
        m_rec = recall_score(group['target'], group['y_pred'], zero_division=0)
        per_model_results.append({
            "Model Generativ": model_name,
            "Exemple Test": len(group),
            "Acuratețe (%)": round(m_acc * 100, 2),
            "Recall AI (%)": round(m_rec * 100, 2)
        })

df_per_model = pd.DataFrame(per_model_results)
print(df_per_model.to_string(index=False))

print("\n==================================================")
print("📊 3. IMPORTANȚA CARACTERISTICILOR PE RAID")
print("==================================================")
importances = pd.Series(clf.feature_importances_, index=features).sort_values(ascending=False)
for feat, imp in importances.items():
    print(f"  • {feat:20s}: {imp*100:.2f}%")
