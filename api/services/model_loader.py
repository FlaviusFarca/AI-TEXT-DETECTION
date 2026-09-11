import os
import threading
import logging
from typing import Optional, Tuple

logger = logging.getLogger("textscan.model_loader")

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

HF_MODEL_V1 = "FlaviusA/roberta-v1-ai-detector"
HF_MODEL_V2 = "FlaviusA/roberta-v2-ai-detector"

def resolve_model_dir(folder_name: str, hf_fallback: str) -> str:
    env_var = "MODEL_V1_PATH" if "2" in folder_name else "MODEL_V2_PATH"
    if os.environ.get(env_var) and os.path.exists(os.environ[env_var]):
        return os.environ[env_var]

    candidates = [
        os.path.join(BASE_DIR, folder_name),
        os.path.join(BASE_DIR, "..", folder_name),
        os.path.join(BASE_DIR, "models", folder_name),
        os.path.join(os.getcwd(), folder_name),
        os.path.join(os.getcwd(), "models", folder_name),
        f"/app/{folder_name}",
        f"/app/models/{folder_name}",
    ]
    for c in candidates:
        if os.path.exists(os.path.join(c, "config.json")):
            return os.path.abspath(c)
    return hf_fallback

MODEL_V1_DIR = resolve_model_dir("roberta2", HF_MODEL_V1)
MODEL_V2_DIR = resolve_model_dir("roberta3", HF_MODEL_V2)

def _safe_model_path(path_or_id: str) -> str:
    """
    Ensure local directories are normalized cleanly, but preserve forward slashes
    for remote Hugging Face model repository identifiers (e.g. 'FlaviusA/roberta-v1-ai-detector').
    """
    if os.path.isdir(path_or_id):
        return os.path.normpath(path_or_id)
    return path_or_id

class LazyModelLoader:
    """
    Thread-safe lazy model loader.
    Only loads neural transformer models and tokenizers into GPU/RAM when explicitly requested,
    avoiding heavy startup overhead and saving memory when only one model is used.
    """
    def __init__(self):
        self._lock = threading.Lock()
        self.device = None
        self.tokenizer = None
        self.models = {}

    def _init_device(self):
        if self.device is None:
            import torch
            self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    def get_tokenizer(self):
        with self._lock:
            if self.tokenizer is None:
                from transformers import RobertaTokenizer
                self._init_device()
                # Default to V1/V2 shared RoBERTa BPE vocabulary
                self.tokenizer = RobertaTokenizer.from_pretrained(_safe_model_path(MODEL_V1_DIR))
            return self.tokenizer

    def get_model(self, model_key: str):
        key = "v1" if model_key == "v1" else "v2"
        with self._lock:
            if key not in self.models:
                import torch
                from transformers import RobertaForSequenceClassification
                self._init_device()
                model_dir = MODEL_V1_DIR if key == "v1" else MODEL_V2_DIR
                logger.info("[ModelLoader] Lazy loading RoBERTa %s onto %s from %s...", key.upper(), self.device, model_dir)
                model = RobertaForSequenceClassification.from_pretrained(_safe_model_path(model_dir))
                model.to(self.device)
                model.eval()
                self.models[key] = model
                logger.info("[ModelLoader] RoBERTa %s loaded successfully.", key.upper())
            return self.models[key]

    def clear_gpu_cache(self):
        with self._lock:
            import torch
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
