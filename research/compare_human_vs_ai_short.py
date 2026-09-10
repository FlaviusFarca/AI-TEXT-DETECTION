import sys
import pandas as pd
import re

sys.stdout.reconfigure(encoding='utf-8')

# Sample short human texts from social media, casual emails, and short human answers
HUMAN_SHORT_SAMPLES = [
    "Hey John, im gonna be a bit late for the meeting today because of heavy traffic. See u in 10 mins!",
    "i think quantum computers are just super fast computers that use qubits instead of bits but im not 100% sure lol",
    "Plants use sunlight to make food from water and carbon dioxide. Its pretty cool how leaves absorb light.",
    "Artificial intelligence models learn by analyzing data and guessing the answer until they get it right.",
    "Can you send me the file when you get a chance? Thanks!"
]

AI_SHORT_SAMPLES = [
    "AI models train by processing huge amounts of example data, making predictions, and comparing them to correct answers. Errors are measured and corrected using techniques like gradient descent.",
    "Artificial intelligence models learn by studying many examples, finding patterns, and adjusting internal settings after mistakes. During training, the model repeatedly compares its predictions with correct answers.",
    "Artificial intelligence model training works by feeding a computer system vast amounts of data. The model makes predictions, checks for errors against real answers, and continuously adjusts its internal settings.",
    "Training an AI is like teaching a child with flashcards. You show it millions of examples, correct its mistakes, and adjust its internal connections until it reliably recognizes patterns.",
    "Artificial intelligence models train by processing large amounts of data examples. They make predictions, compare them to correct answers, and adjust their internal settings to reduce mistakes."
]

def analyze_batch(texts, category):
    res = []
    for t in texts:
        words = re.findall(r'\b\w+\b', t)
        wc = len(words)
        if wc == 0: continue
        avg_len = sum(len(w) for w in words) / wc
        ttr = len(set(w.lower() for w in words)) / wc
        formal_count = len([w for w in words if re.search(r'(tion|ment|ity|ance|ence|ive|al|ized)$', w.lower())])
        informal_count = len([w for w in words if w.lower() in ['gonna', 'wanna', 'u', 'r', 'lol', 'im', 'cant', 'dont', 'yeah', 'pretty', 'cool', 'thanks', 'hey', 'mins']])
        
        res.append({
            "category": category,
            "word_count": wc,
            "avg_word_len": round(avg_len, 2),
            "ttr": round(ttr, 2),
            "formal_pct": round((formal_count / wc) * 100, 1),
            "informal_pct": round((informal_count / wc) * 100, 1)
        })
    return pd.DataFrame(res)

human_df = analyze_batch(HUMAN_SHORT_SAMPLES, "Human Short Text")
ai_df = analyze_batch(AI_SHORT_SAMPLES, "AI Short Text (Constrained)")

combined = pd.concat([human_df, ai_df])

print("==================================================")
print("  COMPARAȚIE DIRECTĂ: UMAN SCURT vs AI SCURT")
print("==================================================")
summary = combined.groupby("category")[["avg_word_len", "ttr", "formal_pct", "informal_pct"]].mean()
print(summary.round(2).to_string())
