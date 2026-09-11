import re
import math
from typing import Dict, Any

def count_syllables(word: str) -> int:
    """Calculate the syllable count of an English word using regex heuristics."""
    w = re.sub(r'(?:[^laeiouy]|ed|es|e)$', '', word.lower())
    w = re.sub(r'^y', '', w)
    return max(1, len(re.findall(r'[aeiouy]{1,2}', w)))

def extract_stylometric_metrics(text: str) -> Dict[str, Any]:
    """
    Extract shared stylometric, complexity, and readability metrics from text.
    Returns dictionary with raw and formatted metrics:
    num_words, num_sentences, avg_word_len, words_per_sentence, wps,
    ttr, rttr, syllables, spw, flesch_score, ari_score, formal_pct, punct_density, etc.
    """
    if not text or not text.strip():
        return {}

    words = re.findall(r'\b\w+\b', text)
    num_words = len(words)
    if num_words == 0:
        return {}

    sentences = [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]
    num_sentences = max(1, len(sentences))
    num_chars = sum(len(w) for w in words)

    avg_word_len = num_chars / num_words
    words_per_sentence = num_words / num_sentences
    unique_words = set(w.lower() for w in words)
    ttr = len(unique_words) / num_words
    rttr = len(unique_words) / math.sqrt(num_words)

    syllables = sum(count_syllables(w) for w in words)
    spw = syllables / num_words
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
        "num_sentences": float(num_sentences),
        "avg_word_len": float(avg_word_len),
        "words_per_sentence": float(words_per_sentence),
        "wps": float(words_per_sentence),
        "unique_words_count": len(unique_words),
        "ttr": float(ttr),
        "rttr": float(rttr),
        "syllables": int(syllables),
        "spw": float(spw),
        "flesch_score": float(flesch),
        "ari_score": float(ari),
        "formal_pct": float(formal_pct),
        "punct_density": float(punct_density),
    }
