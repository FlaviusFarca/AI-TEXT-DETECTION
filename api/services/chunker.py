import re
import hashlib
from typing import List, Tuple

class SentenceChunker:
    def __init__(self, max_cache_size: int = 100):
        self._cache = {}
        self._max_cache = max_cache_size

    def chunk_text_by_sentences(self, text: str, tokenizer, max_chunk_tokens: int = 126) -> List[List[int]]:
        """
        Splits text into chunks respecting sentence boundaries so contextual attention is preserved.
        Leverages hashing to cache chunking results for identical inputs.
        """
        text_hash = hashlib.sha256(f"{text}_{max_chunk_tokens}".encode("utf-8")).hexdigest()
        if text_hash in self._cache:
            return self._cache[text_hash]

        raw_sentences = [s.strip() for s in re.split(r'(?<=[.!?])\s+|\n{2,}', text) if s.strip()]
        if not raw_sentences:
            raw_sentences = [text.strip()]
            
        chunks = []
        current_chunk_tokens = []
        
        for sentence in raw_sentences:
            s_tokens = tokenizer.encode(sentence, add_special_tokens=False)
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

        # LRU-like cache management
        if len(self._cache) >= self._max_cache:
            self._cache.pop(next(iter(self._cache)))
        self._cache[text_hash] = chunks
            
        return chunks
