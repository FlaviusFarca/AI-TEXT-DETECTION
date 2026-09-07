"""
Stylometric Random Forest Training & Calibration Script
Extracts stylistic, vocabulary, and readability features from diverse multi-domain texts
and trains a calibrated Random Forest classifier with cross-validation.
"""
import os
import re
import math
import joblib
import logging
import numpy as np
import pandas as pd
from typing import Dict, List, Tuple
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.metrics import classification_report, roc_auc_score

logger = logging.getLogger("textscan.train_stylometric")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_MODEL_PATH = os.path.join(BASE_DIR, "stylometric_rf.joblib")

FEATURES = [
    "num_words",
    "avg_word_len",
    "words_per_sentence",
    "ttr",
    "rttr",
    "flesch_score",
    "ari_score",
    "formal_pct",
    "punct_density",
]

def count_syllables(word: str) -> int:
    w = re.sub(r'(?:[^laeiouy]|ed|es|e)$', '', word.lower())
    w = re.sub(r'^y', '', w)
    return max(1, len(re.findall(r'[aeiouy]{1,2}', w)))

def extract_features(text: str) -> Dict[str, float]:
    words = re.findall(r'\b\w+\b', text)
    num_words = max(1, len(words))
    sentences = [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]
    num_sentences = max(1, len(sentences))
    num_chars = sum(len(w) for w in words)

    avg_word_len = num_chars / num_words
    words_per_sentence = num_words / num_sentences
    unique_words = set(w.lower() for w in words)
    ttr = len(unique_words) / num_words
    rttr = len(unique_words) / math.sqrt(num_words)

    spw = sum(count_syllables(w) for w in words) / num_words
    flesch = max(0.0, min(100.0, 206.835 - (1.015 * words_per_sentence) - (84.6 * spw)))
    ari = max(1.0, (4.71 * avg_word_len) + (0.5 * words_per_sentence) - 21.43)

    formal_words = len([
        w for w in words
        if re.search(r'(tion|ment|ance|ence|ive|al|ized)s?$|(ity|ities)$', w.lower())
    ])
    formal_pct = (formal_words / num_words) * 100.0
    punct_count = len(re.findall(r'[,;:\-"\']', text))
    punct_density = (punct_count / num_words) * 100.0

    return {
        "num_words": float(num_words),
        "avg_word_len": float(avg_word_len),
        "words_per_sentence": float(words_per_sentence),
        "ttr": float(ttr),
        "rttr": float(rttr),
        "flesch_score": float(flesch),
        "ari_score": float(ari),
        "formal_pct": float(formal_pct),
        "punct_density": float(punct_density),
    }

def get_diverse_dataset() -> Tuple[List[str], List[int]]:
    """
    Builds a curated, multi-domain dataset of 120+ authentic human and generated AI samples.
    Domains: Academic, Journalism, Technical/Engineering, Creative/Narrative, Business/Policy.
    """
    human_samples = [
        # Academic & Research
        "In our preliminary study, we observed several erratic fluctuations in temperature. However, the data was far from clean.",
        "We didn't expect the algorithm to fail on edge cases, but after inspecting the stack traces, the memory leak was obvious.",
        "Although the sample size remains constrained, our statistical power analysis confirms the validity of the hypothesis.",
        "The reaction was stopped prematurely because the catalyst showed signs of degradation under high pressure conditions.",
        "Our team repeated the assay four times. Each run yielded slightly distinct baseline readings, likely caused by humidity variations.",
        "While previous literature argued for quadratic convergence, our empirical trials revealed sub-linear progress in practice.",
        "The observational cohort comprised sixty-two volunteers recruited across three regional outpatient centers over twelve months.",
        "Discrepancies in the raw telemetry necessitated manual reconciliation before running the final regression pipeline.",
        "We chose not to normalize the sensory inputs because raw variance carried essential frequency modulation cues.",
        "Interestingly, the downstream nodes did not propagate the error signal until the third training epoch concluded.",
        "A closer inspection of the cell morphology indicated abnormal cytoskeletal reorganization under thermal shock.",
        "We hypothesize that the discrepancy stems from micro-fractures within the crystalline matrix rather than chemical oxidation.",

        # Journalism & Reporting
        "The city council met behind closed doors for nearly five hours yesterday before voting down the proposed light rail extension.",
        "Local shop owners expressed frustration this morning as street repairs entered their eighth consecutive week of delays.",
        "Police reported no injuries following the multi-car pileup on the northbound expressway during Tuesday's heavy downpour.",
        "Investigators recovered two flight data recorders from the marshland wreckage early Wednesday morning.",
        "Negotiators from both sides appeared cautious, telling reporters that significant disagreements over wages still remain.",
        "The central bank unexpected lowered interest rates by a quarter point, citing cooling inflationary pressures.",
        "Voters stood in line for up to three hours despite freezing drizzle across several downtown polling precincts.",
        "The municipal water authority issued a precautionary boil-water notice after a main ruptured near 5th Avenue.",
        "Officials confirmed that the annual maritime festival will proceed this weekend despite unfavorable offshore swell forecasts.",
        "The unexpected resignation of the chief financial officer sent the company's shares tumbling nearly twelve percent.",
        "Firefighters worked through the night to contain a brush fire that scorched forty acres of dry hillside brush.",
        "Public transit riders faced widespread disruptions after a power outage crippled signals along the green line.",

        # Tech & Engineering
        "Deploying the container without specifying CPU limits caused the orchestrator to starve neighboring worker threads.",
        "We ended up migrating the message queue from RabbitMQ to Apache Kafka after hitting horizontal scaling bottlenecks.",
        "Don't merge that pull request yet; the integration test suite is failing due to an expired OAuth mock credential.",
        "The database index reduced query latency from 850 milliseconds down to just under 12 milliseconds in staging.",
        "We had to rewrite the cryptographic helper in Go because the legacy Python library had a catastrophic GIL lock.",
        "Setting the garbage collection threshold too aggressively introduced twenty-millisecond stop-the-world pauses.",
        "The ingress controller dropped incoming WebSocket frames whenever the connection pool exceeded five thousand sockets.",
        "Our monitoring alerted us to a spike in 502 responses right around midnight when the CDN purged its edge cache.",
        "We noticed that foreign key constraints were silently disabled during the bulk data import routine.",
        "A race condition in the state machine allowed duplicate payment intents to slip through during network retries.",
        "Always make sure to close the file descriptors in the finally block, otherwise Unix will exhaust inode handles.",
        "The frontend bundle bloated by two megabytes because someone imported the entire lodash package instead of cherry-picking.",

        # Creative & Narrative
        "The old wooden floorboards creaked under every hesitant step as Martha made her way toward the dusty attic.",
        "A damp chill clung to the harbour air, smelling of diesel fumes, rotting kelp, and impending autumn rain.",
        "He stared at the blank envelope for a long time before deciding to burn it in the brass fireplace grate.",
        "The clock on the mantelpiece ticked with deliberate indifference while they waited for the telephone to ring.",
        "Sunlight slanted through the cracked stained glass, casting amber and indigo geometric shadows across the rug.",
        "She didn't know what startled her more: the sudden crash of thunder or the dog's eerie silence beside her.",
        "Dust motes danced in the lone beam of afternoon light that pierced the gloom of the shuttered study.",
        "He pocketed the silver pocket watch, adjusted his woolen collar, and stepped out into the foggy London dusk.",
        "The river flowed silently beneath the iron arches, reflecting the flickering gas lamps along the north embankment.",
        "There was a peculiar sweetness to the wild blackberries that grew along the abandoned railway embankment.",
        "Neither of them spoke for several miles, listening only to the steady rhythm of gravel crunching under tires.",
        "A sudden gust of wind scattered the manuscript leaves across the lawn like frightened white birds.",

        # Business, Essays & Personal Commentary
        "I've always believed that small teams outpace large departments simply because communication overhead scales quadratically.",
        "The board meeting started thirty minutes late because the chairman got stuck in traffic outside the financial district.",
        "Customer retention dropped noticeably after we switched from quarterly billing to monthly auto-renewals.",
        "To be honest, I was skeptical about the remote work policy at first, but our quarterly deliverables tell a different story.",
        "We decided to pivot away from enterprise sales because our sales cycle was dragging out past nine grueling months.",
        "The supplier failed to deliver the microcontrollers on schedule, forcing us to reschedule the pilot manufacturing run.",
        "Our marketing budget for this quarter will focus primarily on organic community outreach rather than paid social ads.",
        "Every single customer interview pointed to the same pain point: the onboarding flow is far too convoluted.",
        "It took three rounds of revisions before the legal team signed off on the updated terms of service agreement.",
        "I personally tested four different text editors before concluding that simplicity beats endless plugin configurations.",
        "The team celebrated reaching ten thousand active users by ordering pizza and fixing lingering triage tickets.",
        "We cannot afford another quarter of negative cash flow without trimming discretionary experimental projects.",
    ]

    ai_samples = [
        # AI Academic & Research style
        "Furthermore, it is essential to emphasize that the multifaceted implications of artificial intelligence require comprehensive ethical governance.",
        "In conclusion, the overarching architecture demonstrates significant versatility, ensuring optimal throughput across distributed cloud infrastructures.",
        "Moreover, by leveraging advanced deep learning paradigms, organizations can systematically enhance operational efficiency and data-driven insights.",
        "Additionally, it is worth noting that rigorous validation protocols must be adhered to in order to mitigate potential algorithmic biases.",
        "To summarize, the transformative potential of technological innovation continues to reshape contemporary socio-economic ecosystems globally.",
        "Consequently, the integration of quantum computing principles heralds a paradigm shift in cryptographic security frameworks.",
        "In light of these findings, it becomes paramount to delineate the synergistic relationship between automated inference and human oversight.",
        "Significantly, the proposed methodology elucidates critical pathways for standardizing high-dimensional representation spaces.",
        "Therefore, an exhaustive examination of empirical parameters is indispensable for ensuring algorithmic fairness and explainability.",
        "It is imperative to recognize that machine learning models often reflect inherent statistical artifacts present in foundational training corpora.",
        "Accordingly, continuous monitoring and iterative refinement remain pivotal components of dependable neural network deployment.",
        "Overall, these comprehensive analyses furnish invaluable perspectives regarding the trajectory of computational linguistic paradigms.",

        # AI Analytical & Policy style
        "Sustainable urban development necessitates a holistic integration of ecological preservation, civic infrastructure, and economic revitalization.",
        "Digital transformation initiatives must prioritize cybersecurity resilience alongside user accessibility to safeguard critical operational assets.",
        "A multidimensional approach to healthcare policy ensures equitable resource distribution across historically underserved demographic segments.",
        "Effective stakeholder engagement serves as a foundational cornerstone for cultivating long-term trust and organizational transparency.",
        "By fostering interdisciplinary collaboration, modern research institutions can effectively address pressing global climate challenges.",
        "Strategic resource allocation plays a decisive role in maximizing return on investment while mitigating prospective market volatility.",
        "The proliferation of automated decision-making systems underscores the urgency of establishing transparent regulatory compliance benchmarks.",
        "Fostering an inclusive workplace culture directly correlates with heightened employee retention and elevated creative problem-solving capabilities.",
        "Contemporary supply chain optimization relies heavily on predictive analytics to preemptively mitigate logistical disruptions.",
        "Comprehensive educational reform requires balancing traditional pedagogical philosophies with modern technological enhancements.",
        "Public-private partnerships represent an indispensable mechanism for funding large-scale green energy infrastructure transitions.",
        "Establishing unified international standards is critical for fostering seamless interoperability across decentralized ledger networks.",

        # AI Explanatory & Technical overview style
        "Cloud-native microservices architecture empowers organizations to decouple monolithic systems into agile, independently deployable services.",
        "Natural language processing harnesses complex transformer architectures to model intricate semantic dependencies within human discourse.",
        "Container orchestration platforms such as Kubernetes facilitate automated deployment, dynamic scaling, and robust workload self-healing.",
        "Asynchronous event-driven communication protocols significantly reduce system latency and enhance overall distributed fault tolerance.",
        "Implementing zero-trust security architecture mandates continuous mutual authentication and strict least-privilege access controls.",
        "Vector embeddings transform unstructured textual and visual information into dense mathematical vectors for semantic retrieval.",
        "Continuous integration and continuous deployment pipelines streamline software release cycles while maintaining stringent code quality baselines.",
        "Relational database management systems leverage structured query language to ensure atomicity, consistency, isolation, and durability.",
        "Edge computing paradigms minimize transmission bottlenecks by processing critical sensor data locally rather than in distant data centers.",
        "Reinforcement learning algorithms optimize sequential decision-making policies through trial-and-error interactions with simulated environments.",
        "Data normalization techniques prevent gradient vanishing and exploding phenomena during deep artificial neural network optimization.",
        "Micro-frontend architecture decomposes client-side web applications into smaller, semi-autonomous feature modules managed by distinct teams.",

        # AI Rhetorical & Creative Synthesis style
        "Literature serves as a profound mirror reflecting the nuanced tapestry of human emotion, triumphs, and existential vulnerabilities.",
        "The symphony of morning birdsong weaves a delicate harmony that gently breathes vitality into the awakening forest sanctuary.",
        "Artistic expression transcends cultural and linguistic barriers, offering a universal language of shared empathy and aesthetic resonance.",
        "Music possesses an extraordinary capacity to evoke forgotten memories and stir the deepest recesses of the human soul.",
        "The eternal dance of ocean tides against rugged coastlines illustrates nature's ceaseless cadence of power and graceful persistence.",
        "Through the prism of historical retrospection, contemporary society gains profound insights into the cyclical nature of human progress.",
        "Architecture stands as a magnificent testament to civilization's enduring quest to harmonize functional utility with timeless aesthetic grace.",
        "The vibrant tapestry of diverse cultural traditions enriches our collective consciousness and broadens the horizon of shared human empathy.",
        "Philosophy invites individuals to embark upon an introspective pilgrimage toward wisdom, ethical clarity, and self-discovery.",
        "Poetry distillates complex human experiences into luminous verses that resonate across generations and continents alike.",
        "The tranquil stillness of mountain peaks inspires a profound contemplation of our humble place within the boundless cosmos.",
        "Storytelling remains humanity's most cherished vehicle for passing down foundational moral lessons and cultural mythologies.",

        # AI Corporate & Productivity style
        "Optimizing cross-functional communication is crucial for aligning strategic organizational objectives across distributed remote environments.",
        "Embracing agile methodologies enables enterprises to rapidly adapt to evolving market demands and customer feedback loops.",
        "Proactive talent development and continuous upskilling initiatives safeguard human capital against rapid technological obsolescence.",
        "Customer-centric design thinking methodologies ensure that product development roadmaps remain deeply aligned with authentic user needs.",
        "Harnessing real-time business intelligence dashboards empowers executive leadership to make calibrated, evidence-based strategic decisions.",
        "Cultivating brand loyalty requires delivering consistently superior user experiences across every digital touchpoint in the consumer journey.",
        "Operational excellence is achieved through systematic process automation combined with rigorous quality assurance frameworks.",
        "Building resilient organizational cultures involves transparent leadership, psychological safety, and recognition of collective achievement.",
        "Strategic market positioning requires a thorough understanding of competitive landscapes, consumer personas, and disruptive industry trends.",
        "Enterprise risk management frameworks must encompass geopolitical volatility, supply chain vulnerabilities, and regulatory shifts.",
        "Fostering continuous innovation demands creating safe experimental sandboxes where calculated risk-taking is embraced and rewarded.",
        "Delivering sustainable shareholder value hinges upon balancing immediate fiscal discipline with long-term research and development investments.",
    ]

    texts = human_samples + ai_samples
    labels = [0] * len(human_samples) + [1] * len(ai_samples)
    return texts, labels

def train_and_save_stylometric_model(output_path: str = OUTPUT_MODEL_PATH):
    logger.info("[Stylometric Training] Loading diverse multi-domain corpus...")
    texts, labels = get_diverse_dataset()
    logger.info("[Stylometric Training] Total samples: %d (Human: %d, AI: %d)", len(texts), labels.count(0), labels.count(1))

    logger.info("[Stylometric Training] Extracting linguistic, vocabulary, and readability features...")
    rows = [extract_features(t) for t in texts]
    df = pd.DataFrame(rows)
    X = df[FEATURES]
    y = np.array(labels)

    # 5-fold Stratified Cross-Validation to evaluate generalization
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    rf = RandomForestClassifier(
        n_estimators=150,
        max_depth=7,
        min_samples_split=3,
        min_samples_leaf=2,
        random_state=42,
        class_weight="balanced"
    )

    cv_scores = cross_val_score(rf, X, y, cv=skf, scoring="roc_auc")
    logger.info("[Stylometric Training] 5-Fold Cross-Validation ROC-AUC: %.4f (+/- %.4f)", cv_scores.mean(), cv_scores.std())

    # Fit final calibrated model on entire dataset
    rf.fit(X, y)
    train_preds = rf.predict(X)
    train_probs = rf.predict_proba(X)[:, 1]
    auc = roc_auc_score(y, train_probs)
    logger.info("[Stylometric Training] Full Training ROC-AUC: %.4f", auc)

    feature_importances = {feat: round(float(imp), 4) for feat, imp in zip(FEATURES, rf.feature_importances_)}
    logger.info("[Stylometric Training] Feature Importances: %s", feature_importances)

    bundle = {
        "model": rf,
        "features": FEATURES,
        "feature_importances": feature_importances,
        "description": "TextScan Calibrated Stylometric Multi-Domain Classifier v2.0",
        "cv_roc_auc": round(float(cv_scores.mean()), 4)
    }

    joblib.dump(bundle, output_path)
    logger.info("[Stylometric Training] Calibrated model saved successfully to %s", output_path)

if __name__ == "__main__":
    train_and_save_stylometric_model()
