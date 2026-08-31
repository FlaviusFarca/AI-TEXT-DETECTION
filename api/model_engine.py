import os

MAX_TOKENS = 128
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

HF_MODEL_V1 = "FlaviusA/roberta-v1-ai-detector"
HF_MODEL_V2 = "FlaviusA/roberta-v2-ai-detector"

def resolve_model_dir(folder_name, hf_fallback):
    same_dir = os.path.join(BASE_DIR, folder_name)
    parent_dir = os.path.join(BASE_DIR, "..", folder_name)
    if os.path.exists(os.path.join(same_dir, "config.json")):
        return same_dir
    elif os.path.exists(os.path.join(parent_dir, "config.json")):
        return parent_dir
    return hf_fallback

MODEL_V1_DIR = resolve_model_dir("roberta2", HF_MODEL_V1)
MODEL_V2_DIR = resolve_model_dir("roberta3", HF_MODEL_V2)

class ModelEngine:
    def __init__(self):
        self.device = None
        self.tokenizer = None
        self.model_v1 = None
        self.model_v2 = None

    def load(self):
        import torch
        from transformers import RobertaTokenizer, RobertaForSequenceClassification
        
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        print(f"Loading models on {self.device}...")
        self.tokenizer = RobertaTokenizer.from_pretrained(os.path.normpath(MODEL_V1_DIR))
        
        self.model_v1 = RobertaForSequenceClassification.from_pretrained(os.path.normpath(MODEL_V1_DIR))
        self.model_v1.to(self.device)
        self.model_v1.eval()

        self.model_v2 = RobertaForSequenceClassification.from_pretrained(os.path.normpath(MODEL_V2_DIR))
        self.model_v2.to(self.device)
        self.model_v2.eval()
        print("Models loaded successfully.")

    def is_technical_data(self, text: str) -> bool:
        """
        Detects if a fragment is pure tabular/numeric data, code blocks, or raw punctuation matrices
        without filtering out legitimate prose that contains statistics or years.
        """
        stripped = text.strip()
        if not stripped:
            return True
        chars = [c for c in stripped if not c.isspace()]
        if not chars:
            return True
        
        digits = sum(c.isdigit() for c in chars)
        alphas = sum(c.isalpha() for c in chars)
        punct = sum(not c.isalnum() for c in chars)
        
        total_chars = len(chars)
        digit_ratio = digits / total_chars
        alpha_ratio = alphas / total_chars
        punct_ratio = punct / total_chars
        
        # Pure numeric dumps
        if digit_ratio > 0.40:
            return True
        
        # Heavy punctuation and symbols (code / markdown tables / JSON dumps)
        if punct_ratio > 0.35 and alpha_ratio < 0.50:
            return True
            
        # Very low alphabetical content (symbols, hashes, binary markers)
        if alpha_ratio < 0.40:
            return True
            
        return False

    def chunk_text_by_sentences(self, text: str, max_chunk_tokens: int = 126):
        """
        Splits text into chunks respecting sentence boundaries so contextual attention is preserved.
        """
        import re
        raw_sentences = [s.strip() for s in re.split(r'(?<=[.!?])\s+|\n{2,}', text) if s.strip()]
        if not raw_sentences:
            raw_sentences = [text.strip()]
            
        chunks = []
        current_chunk_tokens = []
        
        for sentence in raw_sentences:
            s_tokens = self.tokenizer.encode(sentence, add_special_tokens=False)
            if not s_tokens:
                continue
                
            # If a single sentence exceeds the max chunk size, split it into slices
            if len(s_tokens) > max_chunk_tokens:
                if current_chunk_tokens:
                    chunks.append(current_chunk_tokens)
                    current_chunk_tokens = []
                for i in range(0, len(s_tokens), max_chunk_tokens):
                    chunks.append(s_tokens[i : i + max_chunk_tokens])
            elif len(current_chunk_tokens) + len(s_tokens) <= max_chunk_tokens:
                current_chunk_tokens.extend(s_tokens)
            else:
                chunks.append(current_chunk_tokens)
                current_chunk_tokens = list(s_tokens)
                
        if current_chunk_tokens:
            chunks.append(current_chunk_tokens)
            
        return chunks

    def sanitize_adversarial_text(self, text: str) -> str:
        """
        Strips zero-width stealth characters and maps common homoglyphs to standard Latin.
        Prevents evasion attacks targeting BPE tokenization.
        """
        if not text:
            return ""
            
        invisible_chars = [
            "\u200B", "\u200C", "\u200D", "\uFEFF", "\u00AD",
            "\u200E", "\u200F", "\u2060", "\u2061", "\u2062", "\u2063", "\u2064"
        ]
        for ch in invisible_chars:
            text = text.replace(ch, "")
            
        homoglyphs = {
            'а': 'a', 'А': 'A',
            'е': 'e', 'Е': 'E',
            'о': 'o', 'О': 'O',
            'р': 'p', 'Р': 'P',
            'с': 'c', 'С': 'C',
            'у': 'y', 'У': 'Y',
            'х': 'x', 'Х': 'X',
            'і': 'i', 'І': 'I',
            'ј': 'j', 'Ј': 'J',
            'ѕ': 's', 'Ѕ': 'S',
            'ո': 'n', 'ս': 'u',
        }
        for k, v in homoglyphs.items():
            text = text.replace(k, v)
            
        return text

    def predict(self, model_key: str, text: str, threshold: float = 0.5):
        import torch

        if self.tokenizer is None or self.model_v1 is None or self.model_v2 is None:
            self.load()

        # Sanitize stealth zero-width and homoglyph evasions
        text = self.sanitize_adversarial_text(text)

        model = self.model_v1 if model_key == "v1" else self.model_v2
        
        tokens = self.tokenizer.encode(text, add_special_tokens=False)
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
            chunk_text = self.tokenizer.decode(chunk, skip_special_tokens=True)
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

            input_ids = [self.tokenizer.cls_token_id] + chunk + [self.tokenizer.sep_token_id]
            attention_mask = [1] * len(input_ids)
            valid_inputs.append({"input_ids": input_ids, "attention_mask": attention_mask})
            valid_texts.append(chunk_text)
            valid_weights.append(token_count)
            chunk_order_map.append(i)

        BATCH_SIZE = 16
        for i in range(0, len(valid_inputs), BATCH_SIZE):
            batch = valid_inputs[i:i + BATCH_SIZE]
            max_batch_len = max(len(item["input_ids"]) for item in batch)
            
            batch_input_ids = []
            batch_attention_mask = []
            for item in batch:
                pad_len = max_batch_len - len(item["input_ids"])
                batch_input_ids.append(item["input_ids"] + [self.tokenizer.pad_token_id] * pad_len)
                batch_attention_mask.append(item["attention_mask"] + [0] * pad_len)
            
            try:
                b_input_ids = torch.tensor(batch_input_ids).to(self.device)
                b_att_mask = torch.tensor(batch_attention_mask).to(self.device)

                with torch.no_grad():
                    logits = model(input_ids=b_input_ids, attention_mask=b_att_mask).logits
                    probs = torch.softmax(logits, dim=-1).cpu().tolist()
            except RuntimeError as e:
                if "out of memory" in str(e).lower() or "cuda" in str(e).lower():
                    if torch.cuda.is_available():
                        torch.cuda.empty_cache()
                    # Fallback cleanly to CPU for this batch
                    b_input_ids = torch.tensor(batch_input_ids).to("cpu")
                    b_att_mask = torch.tensor(batch_attention_mask).to("cpu")
                    cpu_model = model.to("cpu")
                    with torch.no_grad():
                        logits = cpu_model(input_ids=b_input_ids, attention_mask=b_att_mask).logits
                        probs = torch.softmax(logits, dim=-1).tolist()
                    # Restore model back to CUDA device for subsequent batches
                    if self.device and self.device.type == "cuda":
                        model.to(self.device)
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

        # Token-length weighted probability aggregation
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

        # Token-length weighted AI percentage calculation
        high_ai_tokens = sum(c.get("num_tokens", 0) for c in high_ai_segments)
        ai_percentage = (high_ai_tokens / total_weight) * 100.0 if total_weight > 0 else 0.0

        # Classification label with Mixed Origin detection for hybrid documents
        if total_weight == 0:
            label = "Human-Written"
        elif weighted_ai >= threshold:
            label = "AI-Generated"
        elif len(high_ai_segments) > 0 and len(chunk_details) > 1 and ai_percentage >= 15.0:
            label = "Mixed Origin"
        else:
            label = "Human-Written"

        return {
            "prob_human": float(weighted_human) * 100.0,
            "prob_ai": float(weighted_ai) * 100.0,
            "num_chunks": len(chunks),
            "high_ai_segments": high_ai_segments,
            "all_segments": chunk_details,
            "ai_percentage": round(ai_percentage, 1),
            "label": label,
            "model_key": model_key
        }

    def _empty_result(self):
        return {
            "prob_human": 0.0,
            "prob_ai": 0.0,
            "num_chunks": 0,
            "high_ai_segments": [],
            "all_segments": [],
            "ai_percentage": 0.0,
            "label": "Unknown",
            "model_key": ""
        }

engine = ModelEngine()
