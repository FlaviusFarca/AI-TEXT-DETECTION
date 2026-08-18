import torch
import torch.nn.functional as F

def run_model_comparison(text, resources):
    tokenizer = resources["tokenizer"]
    model_v1 = resources["models"]["v1"]
    model_v2 = resources["models"]["v2"]
    
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    
    inputs = tokenizer(
        text,
        return_tensors="pt",
        truncation=True,
        max_length=512,
        padding=True,
    ).to(device)
    
    res = []
    for model in [model_v1, model_v2]:
        with torch.no_grad():
            logits = model(**inputs).logits
            probs = torch.softmax(logits, dim=-1).squeeze(0).cpu().tolist()
            res.append({
                "prob_human": probs[0] * 100,
                "prob_ai": probs[1] * 100
            })
            
    return res[0], res[1]
