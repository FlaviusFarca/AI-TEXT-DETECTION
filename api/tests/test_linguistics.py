import pytest
from linguistics import compute_text_linguistics

def test_linguistics_empty_or_whitespace():
    assert compute_text_linguistics("") is None
    assert compute_text_linguistics("   \n\t  ") is None
    assert compute_text_linguistics(None) is None

def test_linguistics_valid_text():
    sample = (
        "Artificial intelligence is transforming industries across the globe. "
        "Natural language processing allows computers to understand human language. "
        "Deep learning architectures, such as transformers, achieve state-of-the-art results."
    )
    result = compute_text_linguistics(sample)
    assert result is not None
    assert isinstance(result, dict)
    
    required_keys = ["num_words", "wps", "ttr", "flesch", "ari", "formal_pct", "avg_word_len", "sentiment"]
    for key in required_keys:
        assert key in result, f"Key {key} missing from linguistics result"
    
    assert result["num_words"] > 0
    assert result["wps"] > 0.0
    assert 0.0 <= result["ttr"] <= 1.0
    assert result["sentiment"] in ["Positive", "Negative", "Neutral"]
    assert result["formal_pct"] >= 0.0

def test_linguistics_single_word():
    result = compute_text_linguistics("Supercalifragilisticexpialidocious")
    assert result is not None
    assert result["num_words"] == 1
    assert result["ttr"] == 1.0
