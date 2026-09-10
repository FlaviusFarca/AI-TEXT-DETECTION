import re
import math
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

    # Sentiment analysis (sampled to 5,000 characters for high-throughput performance)
    sentiment_sample = text[:5000] if len(text) > 5000 else text
    try:
        blob = TextBlob(sentiment_sample)
        polarity = blob.sentiment.polarity
    except Exception:
        polarity = 0.0

    if polarity > 0.1:
        sentiment = "Positive"
    elif polarity < -0.1:
        sentiment = "Negative"
    else:
        sentiment = "Neutral"
    
    # Feature attributions (Explainable AI)
    attributions = []
    
    # 1. Lexical Diversity
    if ttr >= 0.70:
        attributions.append({
            "feature": "Lexical Diversity (TTR)",
            "value": f"{ttr:.2f} TTR",
            "direction": "human",
            "impact": "High vocabulary richness characteristic of human writing"
        })
    elif ttr < 0.55 and num_words > 50:
        attributions.append({
            "feature": "Lexical Diversity (TTR)",
            "value": f"{ttr:.2f} TTR",
            "direction": "ai",
            "impact": "Repetitive token distributions typical of synthetic generation"
        })
    else:
        attributions.append({
            "feature": "Lexical Diversity (TTR)",
            "value": f"{ttr:.2f} TTR",
            "direction": "neutral",
            "impact": "Moderate lexical diversity within expected baseline"
        })

    # 2. Sentence Length Uniformity
    if 18.0 <= wps <= 26.0 and num_words > 40:
        attributions.append({
            "feature": "Sentence Length Uniformity",
            "value": f"{wps:.1f} w/s",
            "direction": "ai",
            "impact": "Consistent sentence pacing characteristic of LLM responses"
        })
    elif wps < 16.0 or wps > 30.0:
        attributions.append({
            "feature": "Sentence Length Burstiness",
            "value": f"{wps:.1f} w/s",
            "direction": "human",
            "impact": "Varied phrase lengths reflecting natural human prose burstiness"
        })
    else:
        attributions.append({
            "feature": "Sentence Length",
            "value": f"{wps:.1f} w/s",
            "direction": "neutral",
            "impact": "Standard sentence length pacing"
        })

    # 3. Formal Academic Suffix Density
    if formal_pct >= 7.0:
        attributions.append({
            "feature": "Formal Suffix Concentration",
            "value": f"{formal_pct:.1f}%",
            "direction": "ai",
            "impact": "High density of formal morphemes (-tion, -ment, -ized)"
        })
    elif formal_pct <= 3.5:
        attributions.append({
            "feature": "Formal Suffix Concentration",
            "value": f"{formal_pct:.1f}%",
            "direction": "human",
            "impact": "Organic distribution of conversational and colloquial morphemes"
        })
    else:
        attributions.append({
            "feature": "Formal Suffix Concentration",
            "value": f"{formal_pct:.1f}%",
            "direction": "neutral",
            "impact": "Moderate usage of academic suffixes"
        })

    # 4. Readability Grade Level
    if ari >= 13.0:
        attributions.append({
            "feature": "Syntactic Complexity (ARI)",
            "value": f"Grade {int(round(ari))}",
            "direction": "ai",
            "impact": "Advanced collegiate syntax structures"
        })
    elif ari <= 9.0:
        attributions.append({
            "feature": "Syntactic Complexity (ARI)",
            "value": f"Grade {int(round(ari))}",
            "direction": "human",
            "impact": "Direct, accessible sentence structure"
        })
    else:
        attributions.append({
            "feature": "Syntactic Complexity (ARI)",
            "value": f"Grade {int(round(ari))}",
            "direction": "neutral",
            "impact": "Standard readable prose structure"
        })

    # Language Detection Guardrail
    lang_info = detect_text_language(text)

    return {
        "num_words": num_words,
        "wps": round(wps, 1),
        "ttr": round(ttr, 2),
        "flesch": round(flesch, 1),
        "ari": round(ari, 1),
        "formal_pct": round(formal_pct, 1),
        "avg_word_len": round(avg_word_len, 1),
        "sentiment": sentiment,
        "feature_attributions": attributions,
        "language_info": lang_info
    }

try:
    from langdetect import detect_langs, DetectorFactory
    DetectorFactory.seed = 0
except ImportError:
    detect_langs = None

def detect_text_language(text: str) -> dict:
    """
    Detects input language using langdetect.
    Returns language metadata and guardrail warning for non-English texts.
    """
    if not text or len(text.strip()) < 15 or detect_langs is None:
        return {"language": "en", "is_english": True, "confidence": 1.0, "warning": None}
    
    try:
        langs = detect_langs(text)
        if langs:
            top = langs[0]
            is_en = top.lang == "en"
            warning = None if is_en else f"Detected language is '{top.lang.upper()}'. RoBERTa models are calibrated on English benchmarks (HC3/RAID); results may be inaccurate."
            return {
                "language": top.lang,
                "is_english": is_en,
                "confidence": round(top.prob, 2),
                "warning": warning
            }
    except Exception:
        pass
    
    return {"language": "en", "is_english": True, "confidence": 1.0, "warning": None}
