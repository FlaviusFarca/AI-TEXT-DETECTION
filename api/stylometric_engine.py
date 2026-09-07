import os
import re
import math
import logging
import joblib
import pandas as pd
import numpy as np
from typing import Dict, Any, List

logger = logging.getLogger("textscan.stylometric")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "stylometric_rf.joblib")

class StylometricEngine:
    def __init__(self):
        self.model = None
        self.features = None
        self.feature_importances = None
        self.load()

    def load(self):
        if os.path.exists(MODEL_PATH):
            bundle = joblib.load(MODEL_PATH)
            self.model = bundle.get("model")
            self.features = bundle.get("features", [
                "num_words", "avg_word_len", "words_per_sentence",
                "ttr", "rttr", "flesch_score", "ari_score",
                "formal_pct", "punct_density"
            ])
            self.feature_importances = bundle.get("feature_importances", {})
        else:
            logger.info("[StylometricEngine] Model not found at %s. Auto-generating baseline model...", MODEL_PATH)
            try:
                from train_stylometric import train_and_save_stylometric_model
                train_and_save_stylometric_model(MODEL_PATH)
                bundle = joblib.load(MODEL_PATH)
                self.model = bundle.get("model")
                self.features = bundle.get("features")
                self.feature_importances = bundle.get("feature_importances", {})
            except Exception as e:
                logger.warning("[StylometricEngine Warning] Could not auto-train model: %s", e)

    def count_syllables(self, word: str) -> int:
        w = re.sub(r'(?:[^laeiouy]|ed|es|e)$', '', word.lower())
        w = re.sub(r'^y', '', w)
        return max(1, len(re.findall(r'[aeiouy]{1,2}', w)))

    def extract_features(self, text: str) -> Dict[str, float]:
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

        spw = sum(self.count_syllables(w) for w in words) / num_words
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
            "num_words": float(num_words),
            "avg_word_len": float(avg_word_len),
            "words_per_sentence": float(words_per_sentence),
            "ttr": float(ttr),
            "rttr": float(rttr),
            "flesch_score": float(flesch),
            "ari_score": float(ari),
            "formal_pct": float(formal_pct),
            "punct_density": float(punct_density)
        }

    def _calibrate_probability(self, raw_p: float, temperature: float = 1.2) -> float:
        """
        Calibrates raw Random Forest probability via temperature scaling to avoid
        overconfident extremes, smoothly bounded between 2% and 98%.
        """
        eps = 1e-5
        clipped = max(eps, min(1.0 - eps, raw_p))
        logit = math.log(clipped / (1.0 - clipped))
        scaled = logit / temperature
        calibrated = 1.0 / (1.0 + math.exp(-scaled))
        return max(0.02, min(0.98, calibrated))

    def predict(self, text: str, threshold: float = 0.5) -> Dict[str, Any]:
        if not text or not text.strip() or self.model is None:
            return self._empty_result()

        # Split text into sentence fragments for segment-level explainability
        raw_sentences = [s.strip() for s in re.split(r'(?<=[.!?])\s+', text) if s.strip()]
        if not raw_sentences:
            raw_sentences = [text.strip()]

        # Global document features
        doc_feat = self.extract_features(text)
        df_doc = pd.DataFrame([doc_feat])[self.features]
        doc_probs = self.model.predict_proba(df_doc)[0]  # [prob_human, prob_ai]
        raw_prob_ai = float(doc_probs[1])
        global_prob_ai = self._calibrate_probability(raw_prob_ai)
        global_prob_human = 1.0 - global_prob_ai

        # Per-sentence / segment breakdown
        chunk_details: List[Dict[str, Any]] = []
        high_ai_segments: List[Dict[str, Any]] = []
        threshold_pct = threshold * 100.0

        for i, sentence in enumerate(raw_sentences):
            words = re.findall(r'\b\w+\b', sentence)
            if len(words) < 4:
                # Inherit smoothed document probability for very short phrases
                s_prob_ai = global_prob_ai * 100.0
            else:
                s_feat = self.extract_features(sentence)
                df_s = pd.DataFrame([s_feat])[self.features]
                s_probs = self.model.predict_proba(df_s)[0]
                # Smooth segment score with document context (70% sentence, 30% document)
                s_prob_ai = float(s_probs[1] * 0.70 + global_prob_ai * 0.30) * 100.0

            is_high = s_prob_ai >= threshold_pct
            seg_info = {
                "text": sentence,
                "ai_prob": round(s_prob_ai, 1),
                "is_data": False
            }
            chunk_details.append(seg_info)
            if is_high:
                high_ai_segments.append(seg_info)

        ai_percentage = (len(high_ai_segments) / len(chunk_details)) * 100.0 if chunk_details else 0.0

        return {
            "prob_human": float(global_prob_human * 100.0),
            "prob_ai": float(global_prob_ai * 100.0),
            "num_chunks": len(chunk_details),
            "high_ai_segments": high_ai_segments,
            "all_segments": chunk_details,
            "ai_percentage": round(ai_percentage, 1),
            "label": "AI-Generated" if global_prob_ai >= threshold else "Human-Written",
            "model_key": "rf",
            "model": "Stylometric Random Forest (Statistical baseline)",
            "threshold_pct": threshold_pct
        }

    def _empty_result(self) -> Dict[str, Any]:
        return {
            "prob_human": 0.0,
            "prob_ai": 0.0,
            "num_chunks": 0,
            "high_ai_segments": [],
            "all_segments": [],
            "ai_percentage": 0.0,
            "label": "Unknown",
            "model_key": "rf",
            "model": "Stylometric Random Forest (Statistical baseline)",
            "threshold_pct": 50.0
        }

stylometric_engine = StylometricEngine()
