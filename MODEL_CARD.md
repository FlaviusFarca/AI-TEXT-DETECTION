# TextScan Model Card & Forensic Verification Guide

## 1. System Overview & Model Architecture
TextScan employs a hybrid dual-engine architecture combining deep contextual language representation with statistical stylometry:

1. **RoBERTa-v1 (`roberta2`)**: Pretrained on `roberta-base` fine-tuned on binary AI/Human classification tasks using HC3 (Human ChatGPT Comparison Corpus).
2. **RoBERTa-v2 (`roberta3`)**: Fine-tuned on multi-generator synthetic benchmarks including RAID (Robust AI Detection) and UltraFeedback, with calibrated token attribution and chunked long-document aggregation.
3. **Stylometric Random Forest (`stylometric_rf.joblib`)**: Ensemble of 100 decision trees extracting 9 lexical and syntactic metrics (Type-Token Ratio, Root TTR, Flesch Reading Ease, Automated Readability Index, Formal Suffix Concentration, Punctuation Density, Words Per Sentence, Average Word Length).

---

## 2. Training Benchmarks & Datasets
- **HC3 (Human-ChatGPT Comparison Corpus)**: ~40,000 paired question-answer human vs ChatGPT samples spanning Reddit ELI5, Wikipedia, Medical QA, and Computer Science queries.
- **RAID (Robust AI Detection Benchmark)**: Adversarial evasion benchmark with 11 distinct generative LLMs (GPT-4, Claude 3, Llama 2/3, Mistral, Cohere) and 12 adversarial attacks (QuillBot paraphrasing, leetspeak, homoglyphs, zero-width spaces, token repetition).
- **UltraFeedback & AIGC Diversity Sets**: Cross-domain prompts covering journalistic news, academic essays, narrative creative writing, and legal prose.

---

## 3. Forensic Boundaries & Known Limitations

> [!WARNING]
> Text verification tools should be used as investigative assistance, never as sole determinative evidence for disciplinary or legal outcomes.

### Out-of-Distribution Sensitivity
- **Aggressive Paraphrasing (QuillBot, SpinBot, Back-Translation)**: Heavily paraphrased synthetic text alters RoBERTa attention heads, shifting classification logits toward human distribution. Use dual-model comparison and stylometric burstiness analysis.
- **Short Texts (< 50 Words)**: Insufficient token window for reliable sequence classification. Marked in the UI as *Low Confidence (Short Sample)*.
- **Non-English Input**: The models are strictly trained and calibrated on English language benchmarks. Non-English texts trigger an automatic language guardrail warning.
- **Formulaic / Technical Data**: Code blocks, JSON logs, tables, and tabular datasets contain high token repetition that could trigger false alarms without sanitization.

### False Positive Mitigation Protocol
1. **Calibrated Thresholds**: Defaults to 50% cutoff with user-adjustable sensitivity (60–75% for high-stakes academic review).
2. **Token-Level Attribution**: Inspect per-token saliency rather than trusting a single scalar score.
3. **Stylometric Concordance**: Corroborate neural predictions with lexical diversity and readability scores.
4. **Audit Hash Integrity**: Every verification generates an immutable SHA-256 audit digest.
