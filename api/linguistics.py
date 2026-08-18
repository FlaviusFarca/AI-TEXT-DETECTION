import re
import math
import textstat
from textblob import TextBlob

def compute_text_linguistics(text: str):
    """Calculeaza indicii stilometrici si de complexitate pe text (conform app.py)."""
    if not text or not text.strip():
        return None
    sentences = [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]
    num_sentences = max(1, len(sentences))
    words = re.findall(r'\b\w+\b', text)
    num_words = len(words)
    if num_words == 0:
        return None
    num_chars = sum(len(w) for w in words)
    avg_word_len = num_chars / num_words
    wps = num_words / num_sentences
    unique_words = set(w.lower() for w in words)
    ttr = len(unique_words) / num_words
    
    # Syllable counter
    def count_s(word):
        w = re.sub(r'(?:[^laeiouy]|ed|es|e)$', '', word.lower())
        w = re.sub(r'^y', '', w)
        return max(1, len(re.findall(r'[aeiouy]{1,2}', w)))
    
    syllables = sum(count_s(w) for w in words)
    spw = syllables / num_words
    flesch = max(0, min(100, 206.835 - (1.015 * wps) - (84.6 * spw)))
    ari = max(1, (4.71 * avg_word_len) + (0.5 * wps) - 21.43)
    formal_words = len([w for w in words if re.search(r'(tion|ment|ance|ence|ive|al|ized)s?$|(ity|ities)$', w.lower())])
    formal_pct = (formal_words / num_words) * 100

    # Sentiment analysis
    blob = TextBlob(text)
    polarity = blob.sentiment.polarity
    if polarity > 0.1:
        sentiment = "Positive"
    elif polarity < -0.1:
        sentiment = "Negative"
    else:
        sentiment = "Neutral"
    
    return {
        "num_words": num_words,
        "wps": round(wps, 1),
        "ttr": round(ttr, 2),
        "flesch": round(flesch, 1),
        "ari": round(ari, 1),
        "formal_pct": round(formal_pct, 1),
        "avg_word_len": round(avg_word_len, 1),
        "sentiment": sentiment
    }
