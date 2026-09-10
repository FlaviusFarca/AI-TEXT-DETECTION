import sys
import os
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.metrics import classification_report, accuracy_score, roc_auc_score

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  ANTRENARE CLASIFICATOR STILOMETRIC: GROQ AI VS HUMAN")
print("==================================================")

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
groq_path = os.path.join(BASE_DIR, "groq_linguistic_analysis_report.csv")
hc3_path = os.path.join(BASE_DIR, "hc3_linguistic_analysis_report.csv")

df_groq = pd.read_csv(groq_path)
df_hc3 = pd.read_csv(hc3_path)

# Filtrăm doar textele umane din HC3
df_human = df_hc3[df_hc3['label'] == 'Human'].copy()
df_groq['target'] = 1 # 1 = AI (Groq Models Recent)
df_human['target'] = 0 # 0 = Uman (HC3)

print(f"[+] Număr texte Umane (HC3): {len(df_human):,}")
print(f"[+] Număr texte AI Recente (Groq): {len(df_groq):,}")

# Combinăm dataset-urile
features = ['num_words', 'avg_word_len', 'words_per_sentence', 'ttr', 'rttr', 'flesch_score', 'ari_score', 'formal_pct', 'punct_density']

# Echilibrăm dataset-ul (sub-eșantionăm Human pentru a fi egal cu Groq ~4932)
df_human_sampled = df_human.sample(n=len(df_groq), random_state=42)

combined_df = pd.concat([df_human_sampled, df_groq], ignore_index=True)
combined_df = combined_df.dropna(subset=features)

X = combined_df[features]
y = combined_df['target']

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

print(f"\n[+] Antrenare Random Forest Classifier doar pe caracteristici lingvistice...")
clf = RandomForestClassifier(n_estimators=100, max_depth=8, random_state=42)
clf.fit(X_train, y_train)

y_pred = clf.predict(X_test)
y_prob = clf.predict_proba(X_test)[:, 1]

acc = accuracy_score(y_test, y_pred)
auc = roc_auc_score(y_test, y_prob)

print("\n==================================================")
print(f"📊 PERFORMANȚĂ CLASIFICATOR STILOMETRIC")
print("==================================================")
print(f"Acuratețe (Accuracy): {acc*100:.2f}%")
print(f"Scor ROC-AUC        : {auc:.4f}")
print("\nRaport de clasificare:")
print(classification_report(y_test, y_pred, target_names=['Uman', 'AI (Groq)']))

print("\n==================================================")
print("📊 IMPORTANȚA CARACTERISTICILOR LINGVISTICE (FEATURE IMPORTANCE)")
print("==================================================")
importances = pd.Series(clf.feature_importances_, index=features).sort_values(ascending=False)
for feat, imp in importances.items():
    print(f"  • {feat:20s}: {imp*100:.2f}%")

