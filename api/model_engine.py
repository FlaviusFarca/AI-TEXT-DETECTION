import os
import threading
import time
import math
from typing import Dict, Any, List
from services.text_processor import TextProcessor
from services.chunker import SentenceChunker
from services.model_loader import LazyModelLoader

MAX_TOKENS = 128

class ModelEngine:
    """
    Decoupled Neural Inference Engine.
    Delegates text sanitization, sentence chunking, and lazy model loading
    to specialized Single-Responsibility services.
    """
    def __init__(self):
        self.loader = LazyModelLoader()
        self.chunker = SentenceChunker()
        self.processor = TextProcessor()
        self._device_lock = threading.Lock()

    @property
    def device(self):
        return self.loader.device

    @property
    def tokenizer(self):
        return self.loader.get_tokenizer()

    def load(self):
        """Optional pre-warm method (models are also lazy loaded automatically)."""
        self.loader.get_tokenizer()

    def get_model(self, model_key: str):
        return self.loader.get_model(model_key)

    def get_tokenizer(self):
        return self.loader.get_tokenizer()

    def is_technical_data(self, text: str) -> bool:
        return self.processor.is_technical_data(text)

    def chunk_text_by_sentences(self, text: str, max_chunk_tokens: int = 126):
        return self.chunker.chunk_text_by_sentences(text, self.tokenizer, max_chunk_tokens)

    def sanitize_adversarial_text(self, text: str) -> str:
        return self.processor.sanitize_adversarial_text(text)

    def predict(self, model_key: str, text: str, threshold: float = 0.5) -> Dict[str, Any]:
        import torch
        start_time = time.perf_counter()
        infer_ctx = torch.inference_mode if hasattr(torch, "inference_mode") else torch.no_grad

        # 1. Sanitize stealth zero-width and homoglyph evasions
        text = self.sanitize_adversarial_text(text)

        # 2. Lazy load the requested model & tokenizer
        tokenizer = self.loader.get_tokenizer()
        model = self.loader.get_model(model_key)
        device = self.loader.device

        tokens = tokenizer.encode(text, add_special_tokens=False)
        if not tokens:
            return self._empty_result()

        chunk_size = MAX_TOKENS - 2
        chunks = self.chunk_text_by_sentences(text, max_chunk_tokens=chunk_size)
        if not chunks:
            chunks = [tokens[i : i + chunk_size] for i in range(0, len(tokens), chunk_size)]

        human_probs = []
        ai_probs = []
        chunk_weights = []
        chunk_details = []

        valid_inputs = []
        valid_texts = []
        valid_weights = []
        chunk_order_map = []

        for i, chunk in enumerate(chunks):
            chunk_text = tokenizer.decode(chunk, skip_special_tokens=True)
            token_count = len(chunk)
            if self.is_technical_data(chunk_text):
                chunk_details.append({
                    "text": chunk_text,
                    "ai_prob": 0.0,
                    "is_data": True,
                    "idx": i,
                    "num_tokens": token_count
                })
                continue

            input_ids = [tokenizer.cls_token_id] + chunk + [tokenizer.sep_token_id]
            attention_mask = [1] * len(input_ids)
            valid_inputs.append({"input_ids": input_ids, "attention_mask": attention_mask})
            valid_texts.append(chunk_text)
            valid_weights.append(token_count)
            chunk_order_map.append(i)

        # Adaptive batch sizing: smaller batches for heavy inputs to limit peak memory
        BATCH_SIZE = 8 if len(valid_inputs) > 24 else 16

        with self._device_lock:
            current_device = self.loader.device
            for i in range(0, len(valid_inputs), BATCH_SIZE):
                batch = valid_inputs[i : i + BATCH_SIZE]
                max_batch_len = max(len(item["input_ids"]) for item in batch)

                batch_input_ids = []
                batch_attention_mask = []
                for item in batch:
                    pad_len = max_batch_len - len(item["input_ids"])
                    batch_input_ids.append(item["input_ids"] + [tokenizer.pad_token_id] * pad_len)
                    batch_attention_mask.append(item["attention_mask"] + [0] * pad_len)

                try:
                    b_input_ids = torch.tensor(batch_input_ids).to(current_device)
                    b_att_mask = torch.tensor(batch_attention_mask).to(current_device)

                    with infer_ctx():
                        logits = model(input_ids=b_input_ids, attention_mask=b_att_mask).logits
                        probs = torch.softmax(logits, dim=-1).cpu().tolist()
                except RuntimeError as e:
                    if "out of memory" in str(e).lower() or "cuda" in str(e).lower():
                        # Clear GPU memory and switch permanently to CPU for remaining batches in this request
                        self.loader.clear_gpu_cache()
                        current_device = torch.device("cpu")
                        model = model.to(current_device)
                        b_input_ids = torch.tensor(batch_input_ids).to(current_device)
                        b_att_mask = torch.tensor(batch_attention_mask).to(current_device)
                        with infer_ctx():
                            logits = model(input_ids=b_input_ids, attention_mask=b_att_mask).logits
                            probs = torch.softmax(logits, dim=-1).cpu().tolist()
                    else:
                        raise e

                for j, prob in enumerate(probs):
                    w = valid_weights[i + j]
                    human_probs.append(prob[0])
                    ai_probs.append(prob[1])
                    chunk_weights.append(w)
                    chunk_details.append({
                        "text": valid_texts[i + j],
                        "ai_prob": prob[1] * 100.0,
                        "is_data": False,
                        "idx": chunk_order_map[i + j],
                        "num_tokens": w
                    })

        chunk_details.sort(key=lambda x: x["idx"])
        for c in chunk_details:
            del c["idx"]

        total_weight = sum(chunk_weights)
        if total_weight > 0:
            weighted_human = sum(p * w for p, w in zip(human_probs, chunk_weights)) / total_weight
            weighted_ai = sum(p * w for p, w in zip(ai_probs, chunk_weights)) / total_weight
        else:
            weighted_human = 1.0
            weighted_ai = 0.0

        threshold_pct = threshold * 100.0
        high_ai_segments = [c for c in chunk_details if not c.get("is_data") and c["ai_prob"] >= threshold_pct]
        high_ai_segments.sort(key=lambda x: x["ai_prob"], reverse=True)

        high_ai_tokens = sum(c.get("num_tokens", 0) for c in high_ai_segments)
        ai_percentage = (high_ai_tokens / total_weight) * 100.0 if total_weight > 0 else 0.0

        if total_weight == 0:
            label = "Human-Written"
        elif weighted_ai >= threshold:
            label = "AI-Generated"
        elif len(high_ai_segments) > 0 and len(chunk_details) > 1 and ai_percentage >= 15.0:
            label = "Mixed Origin"
        else:
            label = "Human-Written"

        # OOM Recovery Mechanism: If temporary CPU fallback occurred in this request,
        # clear GPU cache and restore model back to CUDA device so subsequent requests utilize GPU acceleration.
        if current_device != device and device.type == "cuda" and torch.cuda.is_available():
            try:
                self.loader.clear_gpu_cache()
                model.to(device)
            except Exception as restore_err:
                pass

        # Compute empirical standard error of the mean (SEM) and 95% Confidence Interval across fragments
        mean_ai_pct = float(weighted_ai) * 100.0
        if len(ai_probs) > 1:
            chunk_pcts = [p * 100.0 for p in ai_probs]
            variance = sum((p - mean_ai_pct) ** 2 for p in chunk_pcts) / (len(chunk_pcts) - 1)
            std_dev = math.sqrt(max(0.0, variance))
            sem = std_dev / math.sqrt(len(chunk_pcts))
            margin_of_error = 1.96 * sem
            margin_of_error = min(margin_of_error, 25.0)
        elif len(ai_probs) == 1:
            token_len = chunk_weights[0] if chunk_weights else 50
            margin_of_error = max(2.5, min(12.0, 500.0 / max(token_len, 25)))
        else:
            margin_of_error = 0.0

        ci_lower = max(0.0, mean_ai_pct - margin_of_error)
        ci_upper = min(100.0, mean_ai_pct + margin_of_error)
        confidence_interval = {
            "lower": round(ci_lower, 1),
            "upper": round(ci_upper, 1),
            "margin_of_error": round(margin_of_error, 1)
        }

        inference_time_ms = round((time.perf_counter() - start_time) * 1000.0, 1)

        return {
            "prob_human": float(weighted_human) * 100.0,
            "prob_ai": float(weighted_ai) * 100.0,
            "num_chunks": len(chunks),
            "high_ai_segments": high_ai_segments,
            "all_segments": chunk_details,
            "ai_percentage": round(ai_percentage, 1),
            "label": label,
            "model_key": model_key,
            "confidence_interval": confidence_interval,
            "inference_time_ms": inference_time_ms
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
            "model_key": "",
            "confidence_interval": {
                "lower": 0.0,
                "upper": 0.0,
                "margin_of_error": 0.0
            },
            "inference_time_ms": 0.0
        }

engine = ModelEngine()
