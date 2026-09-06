"""
Stylometric Random Forest Training & Documentation Script
Extracts stylistic and readability features from text datasets and trains a calibrated Random Forest classifier.
"""
import os
import re
import math
import joblib
import numpy as np
import pandas as pd
from typing import Dict, List, Tuple
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, roc_auc_score

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_MODEL_PATH = os.path.join(BASE_DIR, "stylometric_rf.joblib")

FEATURES = [
    "num_words",
    "avg_word_len",
    "words_per_sentence",
    "ttr",
    "rttr",
    "flesch_score",
    "ari_score",
    "formal_pct",
    "punct_density",
]

def count_syllables(word: str) -> int:
    w = re.sub(r'(?:[^laeiouy]|ed|es|e)$', '', word.lower())
    w = re.sub(r'^y', '', w)
    return max(1, len(re.findall(r'[aeiouy]{1,2}', w)))

def extract_features(text: str) -> Dict[str, float]:
    words = re.findall(r'\b\w+\b', text)
    num_words = max(1, len(words))
    sentences = [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]
    num_sentences = max(1, len(sentences))
    num_chars = sum(len(w) for w in words)

    avg_word_len = num_chars / num_words
    words_per_sentence = num_words / num_sentences
    unique_words = set(w.lower() for w in words)
    ttr = len(unique_words) / num_words
    rttr = len(unique_words) / math.sqrt(num_words)

    spw = sum(count_syllables(w) for w in words) / num_words
    flesch = max(0.0, min(100.0, 206.835 - (1.015 * words_per_sentence) - (84.6 * spw)))
    ari = max(1.0, (4.71 * avg_word_len) + (0.5 * words_per_sentence) - 21.43)

    formal_words = len([
        w for w in words
        if re.search(r'(tion|ment|ance|ence|ive|al|ized)s?$|(ity|ities)$', w.lower())
    ])
    formal_pct = (formal_words / num_words) * 100.0
    punct_count = len(re.findall(r'[,;:\-"\']', text))
    punct_density = (punct_count / num_words) * 100.0

    return {
        "num_words": num_words,
        "avg_word_len": avg_word_len,
        "words_per_sentence": words_per_sentence,
        "ttr": ttr,
        "rttr": rttr,
        "flesch_score": flesch,
        "ari_score": ari,
        "formal_pct": formal_pct,
        "punct_density": punct_density,
    }

def generate_synthetic_samples() -> Tuple[List[str], List[int]]:
    """Generates balanced synthetic training text when external datasets are not provided."""
    human_texts = [
        "In our preliminary study, we observed several erratic fluctuations in temperature. However, the data wasn't clean at all.",
        "I've always wondered why people prefer coffee over tea. Personally, I enjoy both, but mornings strictly require black espresso!",
        "The committee debated the resolution for over four hours yesterday, reaching no consensus on budgetary allocations for next quarter.",
        "Walking through the crowded street, she noticed the aroma of freshly baked sourdough bread from the corner bakery.",
        "We didn't expect the algorithm to fail on edge cases, but after debugging the logs, the null pointer exception was obvious.",
    ] * 20

    ai_texts = [
        "Furthermore, it is essential to emphasize that the multifaceted implications of artificial intelligence require comprehensive ethical governance.",
        "In conclusion, the overarching architecture demonstrates significant versatility, ensuring optimal throughput across distributed cloud infrastructures.",
        "Moreover, by leveraging advanced deep learning paradigms, organizations can systematically enhance operational efficiency and data-driven insights.",
        "Additionally, it is worth noting that rigorous validation protocols must be adhered to in order to mitigate potential algorithmic biases.",
        "To summarize, the transformative potential of technological innovation continues to reshape contemporary socio-economic ecosystems globally.",
    ] * 20

    texts = human_texts + ai_texts
    labels = [0] * len(human_texts) + [1] * len(ai_texts)
    return texts, labels

def train_and_save_stylometric_model(output_path: str = OUTPUT_MODEL_PATH):
    print("[Stylometric Training] Extracting features from training samples...")
    texts, labels = generate_synthetic_samples()
    
    rows = [extract_features(t) for t in texts]
    df = pd.DataFrame(rows)
    X = df[FEATURES]
    y = np.array(labels)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    rf = RandomForestClassifier(n_estimators=100, max_depth=6, random_state=42)
    rf.fit(X_train, y_train)

    feature_importances = {feat: float(imp) for feat, imp in zip(FEATURES, rf.feature_importances_)}
    print(f"[Stylometric Training] Feature Importances: {feature_importances}")

    bundle = {
        "model": rf,
        "features": FEATURES,
        "feature_importances": feature_importances,
        "description": "TextScan Stylometric Random Forest Classifier"
    }

    joblib.dump(bundle, output_path)
    print(f"[Stylometric Training] Model saved successfully to {output_path}")

if __name__ == "__main__":
    train_and_save_stylometric_model()
