import pytest
from model_engine import ModelEngine

@pytest.fixture(scope="module")
def neural_engine():
    engine = ModelEngine()
    try:
        engine.load()
        engine.get_model("v2")
    except Exception:
        import torch
        from unittest.mock import MagicMock

        mock_tokenizer = MagicMock()
        mock_tokenizer.encode.side_effect = lambda t, **kwargs: [ord(c[0]) % 1000 + 1 for c in t.split()] if t else []
        mock_tokenizer.decode.side_effect = lambda tokens, **kwargs: " ".join(["mock_word"] * len(tokens))
        mock_tokenizer.cls_token_id = 0
        mock_tokenizer.sep_token_id = 2
        mock_tokenizer.pad_token_id = 1

        mock_model = MagicMock()
        def mock_forward(input_ids, attention_mask=None):
            batch_size = input_ids.shape[0]
            mock_out = MagicMock()
            mock_out.logits = torch.tensor([[0.6, 0.4]] * batch_size)
            return mock_out
        mock_model.side_effect = mock_forward
        mock_model.to.return_value = mock_model

        engine.loader.tokenizer = mock_tokenizer
        engine.loader.models["v1"] = mock_model
        engine.loader.models["v2"] = mock_model
        engine.loader.device = torch.device("cpu")
    return engine

def test_is_technical_data(neural_engine):
    assert neural_engine.is_technical_data("") == True
    assert neural_engine.is_technical_data("12345 67890 98765 43210") == True
    assert neural_engine.is_technical_data("!@#$%^&*()_+{}|:<>?") == True
    assert neural_engine.is_technical_data("Natural language processing allows neural models to process human dialogue.") == False
    # Prose with dates and percentage metrics should NOT be marked as technical data
    assert neural_engine.is_technical_data("In 2024, our revenue was 150 million, growing 20% compared to 2023. Total assets reached 450M.") == False

def test_neural_predict_empty_text(neural_engine):
    res = neural_engine.predict("v2", "")
    assert res["num_chunks"] == 0
    assert res["prob_human"] == 0.0
    assert res["prob_ai"] == 0.0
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

def test_neural_predict_custom_threshold(neural_engine):
    text = "Machine learning architectures optimize statistical loss functions."
    # High threshold (e.g. 0.99)
    res_high = neural_engine.predict("v2", text, threshold=0.99)
    if res_high["prob_ai"] < 99.0:
        assert res_high["label"] == "Human-Written"

    # Low threshold (e.g. 0.01)
    res_low = neural_engine.predict("v2", text, threshold=0.01)
    if res_low["prob_ai"] >= 1.0:
        assert res_low["label"] == "AI-Generated"

def test_chunk_text_by_sentences(neural_engine):
    doc = (
        "First sentence discussing transformer models. "
        "Second sentence describing multi-head self-attention. "
        "Third sentence exploring cross-entropy loss functions. "
        "Fourth sentence evaluating RAID benchmark generalization."
    )
    chunks = neural_engine.chunk_text_by_sentences(doc, max_chunk_tokens=50)
    assert len(chunks) >= 1
    for chunk in chunks:
        assert len(chunk) <= 50

def test_sanitize_adversarial_text(neural_engine):
    # Text injected with zero-width characters (\u200B) and Cyrillic homoglyphs ('а', 'е', 'о')
    dirty_text = "Th\u200Bis is а t\uFEFFest s\u200Ce\u043Etеnc\u0435."
    clean = neural_engine.sanitize_adversarial_text(dirty_text)
    assert "\u200B" not in clean
    assert "\uFEFF" not in clean
    assert "\u200C" not in clean
    assert "This is a" in clean

def test_neural_predict_pure_technical_data(neural_engine):
    data_text = "1234567890 987654321 456789123 000111222 333444555 666777888"
    res = neural_engine.predict("v2", data_text, threshold=0.5)
    assert res["prob_ai"] == 0.0
    assert res["prob_human"] == 100.0
    assert res["label"] == "Human-Written"
