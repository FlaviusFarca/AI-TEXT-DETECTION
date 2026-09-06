from collections import OrderedDict
import hashlib
import re
from typing import List, Tuple

class SentenceChunker:
    def __init__(self, max_cache_size: int = 25):
        self._cache = OrderedDict()
        self._max_cache = max_cache_size

    def clear_cache(self):
        self._cache.clear()

    def chunk_text_by_sentences(self, text: str, tokenizer, max_chunk_tokens: int = 126) -> List[List[int]]:
        """
        Splits text into chunks respecting sentence boundaries so contextual attention is preserved.
        Leverages hashing to cache chunking results for identical inputs.
        Skips caching for large texts (>20,000 chars) to avoid memory bloat.
        """
        is_cacheable = len(text) <= 20000
        text_hash = hashlib.sha256(f"{text}_{max_chunk_tokens}".encode("utf-8")).hexdigest() if is_cacheable else None

        if text_hash and text_hash in self._cache:
            self._cache.move_to_end(text_hash)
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

        # LRU cache management
        if is_cacheable and text_hash:
            if len(self._cache) >= self._max_cache:
                self._cache.popitem(last=False)
            self._cache[text_hash] = chunks
            
        return chunks
