# TextScan Model Card & Evaluation Guide

## 1. System Overview & Model Architecture
TextScan performs binary AI/Human text classification using two fine-tuned `roberta-base` (125M parameters, `max_length=128`) models with sentence-aware chunking and token-weighted aggregation:

1. **RoBERTa v1 (`roberta2` / `FlaviusA/roberta-v1-ai-detector`)**: Fine-tuned exclusively on HC3 (Human ChatGPT Comparison Corpus) for 2 epochs (AdamW, lr `2e-5`, batch size 16).
2. **RoBERTa v2 (`roberta3` / `FlaviusA/roberta-v2-ai-detector`)**: Fine-tuned on HC3 extended with 4,932 AI responses generated via Groq API across 5 additional chat/instruct models for 3 epochs (best validation checkpoint retained).

---

## 2. Training Datasets & Splits
- **RoBERTa v1 (HC3 only)**:
  - Balanced subset of HC3: **53,678** samples (26,839 Human, 26,839 ChatGPT).
  - Stratified 80/10/10 split: **42,947** train / **5,363** val / **5,368** test.
  - Generators seen in training: **ChatGPT** only.
- **RoBERTa v2 (HC3 + 5 Groq chat/instruct models)**:
  - Balanced multi-model dataset: **63,542** samples (31,771 Human from HC3, 31,771 AI = 26,839 ChatGPT + 4,932 Groq API generations).
  - Question-level 80/10/10 split across 23,492 unique cleaned questions (prevents topic leakage): **50,626** train / **6,400** val / **6,516** test.
  - Generators seen in training (6 total): **ChatGPT**, **Llama 3.3**, **Llama 4 Scout**, **Llama 3.1**, **gpt-oss-20b**, **gpt-oss-120b**.

---

## 3. Evaluation Benchmarks (Held-Out & External)
- **In-domain test sets**:
  - RoBERTa v1: **99.91%** accuracy (5,368 HC3 test samples).
  - RoBERTa v2: **99.62%** accuracy (6,516 multi-model test samples).
- **Held-out cross-model evaluation**:
  - RoBERTa v1 on `gpt-oss-20b` (497 AI texts): **25.96%** accuracy.
  - RoBERTa v2 on unseen **NVIDIA Nemotron** (`nemotron-3-super-120b-a12b`, 139 AI + 139 Human): **88.49%** accuracy (AI F1 **87.10%**, ROC-AUC **0.9841**, 1 false positive out of 139 human texts).
- **External validation on RAID Benchmark** (zero RAID texts in training; 500 AI + 500 Human per generator):
  - **ChatGPT** (in-domain): **99.20%** accuracy (99.20% F1).
  - **10 unseen generators mean accuracy**: **88.09%** (ranging from **61.30%** on base `Mistral` and **62.00%** on base `MPT` up to **99.00%** on `Llama-chat`).
  - **Human False Positive Rate**: **1.4%** (7/500 human samples).

---

## 4. Known Limitations & Guardrails

> [!WARNING]
> Automated AI detection scores are probabilistic indicators and should not be used as sole determinative evidence for academic, disciplinary, or legal decisions.

- **Base (Non-Chat) Models**: Because RoBERTa v2 was trained only on chat/instruct-aligned models, base completion models without RLHF alignment (such as base `MPT` and `Mistral`) yield substantially lower recall.
- **Aggressive Paraphrasing**: Heavy paraphrasing or multi-hop rewriting shifts token distributions toward human text and lowers detection recall.
- **Short Texts (< 50–80 Words)**: Short passages provide limited token context; confidence is downgraded automatically.
- **Non-English Input**: Both models were trained and evaluated strictly on English text. Non-English inputs trigger an automatic language warning.
- **Technical / Structured Data**: Code blocks, JSON, numeric tables, and logs are filtered as non-prose (`is_data: true`) to reduce false positives.
