import pytest
from stylometric_engine import StylometricEngine

@pytest.fixture(scope="module")
def stylometric_engine():
    engine = StylometricEngine()
    return engine

def test_feature_extraction(stylometric_engine):
    text = (
        "The scientific method is an empirical method of acquiring knowledge "
        "that has characterized the development of science since at least the 17th century."
    )
    features = stylometric_engine.extract_features(text)
    assert isinstance(features, dict)
    
    expected_features = [
        "num_words", "avg_word_len", "words_per_sentence",
        "ttr", "rttr", "flesch_score", "ari_score",
        "formal_pct", "punct_density"
    ]
    for feat in expected_features:
        assert feat in features
        assert isinstance(features[feat], float)
        assert features[feat] >= 0.0

def test_predict_empty_text(stylometric_engine):
    res = stylometric_engine.predict("")
    assert res["num_chunks"] == 0
    assert res["prob_human"] == 50.0
    assert res["prob_ai"] == 50.0
    assert res["label"] == "Unknown"

def test_predict_valid_text(stylometric_engine):
    text = (
        "Furthermore, it is imperative to recognize that contemporary machine learning systems "
        "rely extensively on statistical regularities embedded within massive corpora of unstructured data. "
        "Consequently, these methodologies demonstrate unprecedented predictive capabilities across heterogeneous domains."
    )
    res = stylometric_engine.predict(text, threshold=0.5)
    assert res["num_chunks"] > 0
    assert 0.0 <= res["prob_ai"] <= 100.0
    assert 0.0 <= res["prob_human"] <= 100.0
    assert abs(res["prob_ai"] + res["prob_human"] - 100.0) < 0.1
    assert res["label"] in ["AI-Generated", "Human-Written"]
    assert isinstance(res["all_segments"], list)
    assert len(res["all_segments"]) > 0
