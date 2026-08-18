import pytest
from model_engine import ModelEngine

@pytest.fixture(scope="module")
def neural_engine():
    engine = ModelEngine()
    engine.load()
    return engine

def test_is_technical_data(neural_engine):
    assert neural_engine.is_technical_data("") == True
    assert neural_engine.is_technical_data("12345 67890 98765 43210") == True
    assert neural_engine.is_technical_data("!@#$%^&*()_+{}|:<>?") == True
    assert neural_engine.is_technical_data("Natural language processing allows neural models to process human dialogue.") == False

def test_neural_predict_empty_text(neural_engine):
    res = neural_engine.predict("v2", "")
    assert res["num_chunks"] == 0
    assert res["prob_human"] == 50.0
    assert res["prob_ai"] == 50.0
    assert res["high_ai_segments"] == []
    assert res["all_segments"] == []

def test_neural_predict_short_text(neural_engine):
    text = (
        "In physics, quantum entanglement is a physical phenomenon that occurs when a group of particles "
        "interact in such a way that the quantum state of each particle cannot be described independently."
    )
    res = neural_engine.predict("v2", text, threshold=0.5)
    assert res["num_chunks"] >= 1
    assert 0.0 <= res["prob_ai"] <= 100.0
    assert 0.0 <= res["prob_human"] <= 100.0
    assert res["label"] in ["AI-Generated", "Human-Written"]
    assert len(res["all_segments"]) >= 1
    assert "num_tokens" in res["all_segments"][0]
    assert res["all_segments"][0]["num_tokens"] > 0

def test_neural_predict_long_text_weighted_aggregation(neural_engine):
    # Construct a multi-chunk document (longer than 126 tokens)
    paragraph = (
        "Deep neural networks have revolutionized the field of computational linguistics by enabling models "
        "to learn contextual representations of words from vast quantities of unannotated text corpora. "
        "Transformer architectures rely on multi-head self-attention mechanisms to dynamically capture long-range "
        "dependencies between syntactic and semantic tokens across heterogeneous document structures. "
    )
    long_text = paragraph * 4
    
    res = neural_engine.predict("v2", long_text, threshold=0.5)
    assert res["num_chunks"] > 1
    assert 0.0 <= res["prob_ai"] <= 100.0
    assert 0.0 <= res["prob_human"] <= 100.0
    assert 0.0 <= res["ai_percentage"] <= 100.0
    
    # Ensure every segment has token count and is properly weighted
    for seg in res["all_segments"]:
        assert "num_tokens" in seg
        assert seg["num_tokens"] > 0
