import re

INVISIBLE_CHARS = [
    "\u200B", "\u200C", "\u200D", "\uFEFF", "\u00AD",
    "\u200E", "\u200F", "\u2060", "\u2061", "\u2062", "\u2063", "\u2064"
]

HOMOGLYPHS = {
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

class TextProcessor:
    @staticmethod
    def sanitize_adversarial_text(text: str) -> str:
        """
        Strips zero-width stealth characters and maps common homoglyphs to standard Latin.
        Prevents evasion attacks targeting BPE tokenization.
        """
        if not text:
            return ""
            
        for ch in INVISIBLE_CHARS:
            text = text.replace(ch, "")
            
        for k, v in HOMOGLYPHS.items():
            text = text.replace(k, v)
            
        return text

    @staticmethod
    def is_technical_data(text: str) -> bool:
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
