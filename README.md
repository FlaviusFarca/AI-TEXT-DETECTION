# TextScan — Enterprise AI Text Forensics & Detection Platform

[![CI Pipeline](https://github.com/FlaviusFarca/AI-TEXT-DETECTION/actions/workflows/ci.yml/badge.svg)](https://github.com/FlaviusFarca/AI-TEXT-DETECTION/actions)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110.0-009688.svg?logo=fastapi)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg?logo=next.js)](https://nextjs.org)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.2+-EE4C2C.svg?logo=pytorch)](https://pytorch.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791.svg?logo=postgresql)](https://www.postgresql.org)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D.svg?logo=redis)](https://redis.io)

**TextScan** is a production-grade linguistic forensics and multi-model text verification suite designed for high-consequence academic, legal, and editorial integrity verification. It combines fine-tuned deep bidirectional transformers (**RoBERTa**) with stylometric random forest ensembles to detect synthetic machine-generated text (ChatGPT, Claude, Gemini, Llama) with calibrated confidence scoring and token-level attribution.

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client[Web Browser / API Client] -->|HTTPS :443| Nginx[Nginx Reverse Proxy & SSL Offloader]
    
    subgraph Frontend Tier
        Nginx -->|/| NextApp[Next.js 15 App Router
TypeScript + Tailwind CSS]
        NextApp --> AppShell[AppShell Architecture]
        AppShell --> Hooks[Custom Hooks: useDetection, useBatch, useAuth]
        AppShell --> Context[LanguageContext EN/RO]
    end

    subgraph Backend Tier
        Nginx -->|/api| FastAPI[FastAPI REST Engine]
        FastAPI --> Auth[Dual-Mode Auth: HttpOnly Cookie + Bearer JWT]
        FastAPI --> Limiter[Distributed Redis Rate Limiter]
        FastAPI --> Quota[Word Quota Enforcement: 402 Gate]
        
        FastAPI --> Pipeline[Modular Pipeline]
        Pipeline --> Chunker[services/chunker.py: Sentence Splitter & Cache]
        Pipeline --> Sanitizer[services/text_processor.py: Adversarial Sanitizer]
        Pipeline --> ModelLoader[services/model_loader.py: Thread-Safe Lazy Loader]
        Pipeline --> Stylometric[stylometric_engine.py: 12 Forensic Features]
    end

    subgraph Persistence Tier
        FastAPI --> DB[(PostgreSQL 16 / SQLite via SQLAlchemy)]
        FastAPI --> Redis[(Redis Distributed Rate Limiter)]
        DB --> Alembic[Alembic Database Migrations]
    end
```

---

## 🔬 Research Prototype vs. Production Platform Architecture

The repository is structured to cleanly decouple exploratory academic research from the hardened enterprise web platform:

- **`api/` & `frontend/` (Production Platform Suite)**:
  - Enterprise FastAPI backend with asynchronous I/O, background task workers, Redis sliding-window rate limiters, atomic guest quotas, dual-mode HttpOnly cookie / Bearer JWT auth, and Alembic database migrations.
  - Modern Next.js 15 App Router frontend with Tailwind CSS, responsive accessible components, and client-side forensic visualization.
- **`research/` (Academic Research & Offline Prototype)**:
  - Contains offline model training scripts, exploratory Jupyter notebooks, dataset generation pipelines (RAID, HC3 corpora), and cross-validation evaluations developed during thesis research.
  - Model weights trained in `research/` are serialized or published to Hugging Face (`FlaviusA/roberta-v1-chatgpt-detector`, `FlaviusA/roberta-v2-multi-generator-detector`) and loaded in the production `api/services/model_loader.py` engine via thread-safe lazy loaders.

---

## ✨ Key Forensic Capabilities

1. **Multi-Model Neural Consensus**:
   - **RoBERTa v1 (ChatGPT-Specialized)**: Fine-tuned specifically on ChatGPT outputs for maximum in-domain accuracy.
   - **RoBERTa v2 (Multi-Model Corpus)**: Fine-tuned on a diverse 5-generator synthetic corpus (ChatGPT, Claude, Gemini, Mistral, LLaMA) and calibrated against standardized **RAID** and **HC3** forensic benchmarks for subtle paraphrasing, cross-generator generalization, and mixed-origin text.
   - **Weighted Token Aggregation**: Handles documents of up to 150,000 characters with non-linear length-weighted chunk scoring.
2. **Stylometric Machine Learning**:
   - Random Forest model trained on 12 linguistic forensic markers: Type-Token Ratio (TTR), Hapax Legomena frequency, Automated Readability Index (ARI), Flesch Reading Ease, sentence length variance, and punctuation entropy.
3. **Adversarial Sanitization**:
   - Strips zero-width unicode spaces, homoglyphs, and invisible formatting artifacts commonly injected to evade automated detectors.
4. **Audit Trail & Cryptographic Signatures**:
   - Generates verifiable **SHA-256 document fingerprints**.
   - Produces official signed PDF inspection reports with segment heatmaps and Latin-1 sanitized encoding.

---

## 🔒 Enterprise Security Hardening

- **JWT_SECRET Production Validation**: In production environments (`ENVIRONMENT=production`), the application strictly halts startup if `JWT_SECRET` is unset or shorter than 32 characters.
- **Dual-Mode HttpOnly Authentication & CSRF Protection**:
  - Web browsers receive JWTs via **secure `httpOnly`, `SameSite=Lax` cookies**, eliminating token extraction risks from XSS.
  - State-changing mutating requests (`POST`, `PUT`, `DELETE`) with cookie credentials are protected against Cross-Site Request Forgery (CSRF) via strict `Origin`/`Referer` verification and double-submit `X-CSRF-Token` headers.
  - External API clients authenticate via standard `Authorization: Bearer <token>` or `X-API-Key: <key>` headers (CSRF checks are automatically bypassed for non-browser ambient credential flows).
- **Distributed Redis Guest Quota & Rate Limiter**:
  - Unauthenticated guest visitors are tracked with an isolated per-IP trial quota (1,500 words per 24 hours). State is managed atomically in Redis via `incrby` with a 24-hour TTL, ensuring multi-instance backend workers enforce a unified quota without database user collision.
  - Atomic sliding-window rate limiting (120 req/min per IP, user, or API key).
  - Automatically falls back to high-performance in-memory sliding windows if Redis is not configured.
- **Unicode TrueType PDF Reports**:
  - Incorporates system TrueType fonts (`fonts-dejavu-core` in Docker, Arial on Windows) to preserve Romanian diacritics (`ș`, `ț`, `ă`, `î`, `â`) and international accents without destructive ASCII conversion.
- **Dynamic CORS**:
  - Configurable via `CORS_ORIGINS` environment variable to restrict cross-origin access to authorized frontends.
- **Hardened Nginx Reverse Proxy**:
  - Pre-configured with HSTS headers (`Strict-Transport-Security`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and request burst buffers.

---

## 🗄️ Database & Schema Migrations

TextScan supports multi-dialect execution via SQLAlchemy:
- **Local Dev & Testing**: In-memory or local file `sqlite:///textscan.db` with automated column migrations and seeding.
- **Production**: PostgreSQL 16 with connection pooling (`pool_size=10`, `max_overflow=20`).

### Alembic Migration Commands
```bash
cd api
# Run all pending migrations
alembic upgrade head

# Generate a new migration schema revision
alembic revision --autogenerate -m "describe_schema_change"

# Rollback last migration
alembic downgrade -1
```

---

## 💳 SaaS Quota Enforcement & Tiered Plans

TextScan enforces real-time account word quotas prior to running expensive GPU/CPU inference. When `words_used + new_words > words_limit`, the API gates execution with **HTTP 402 Payment Required**.

| Tier | Word Limit | Primary Features |
| :--- | :--- | :--- |
| **Free Starter** | 5,000 words/mo | RoBERTa v2 single model, single document upload, basic stylometrics |
| **Pro Researcher** | 150,000 words/mo | All 3 forensic models, multi-model comparison, batch uploads, signed PDF reports |
| **Institutional & Lab** | 2,000,000 words/mo | Dedicated API keys, high rate-limit ceiling, zero-retention guarantee |

---

## 🚀 Quick Start Guide

### Prerequisites
- **Python** 3.11+
- **Node.js** 20+ & npm
- (Optional) **Docker** and Docker Compose

---

### Option A: Local Development Setup

#### 1. Backend (FastAPI)
```bash
cd api
pip install -r requirements.txt
python main.py
```
*The API will start at `http://localhost:8000` (Swagger docs available at `http://localhost:8000/docs`).*

#### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
*The web studio will launch at `http://localhost:3000`.*

---

### Option B: Production Docker Deployment

Deploy the full enterprise stack with one command:
```bash
docker-compose up -d --build
```
This deploys:
- `textscan-nginx`: SSL Reverse Proxy (Ports 80 & 443)
- `textscan-frontend`: Next.js Application (Port 3000)
- `textscan-backend`: FastAPI REST Engine (Port 8000)
- `textscan-postgres`: PostgreSQL 16 Database (Port 5432)
- `textscan-redis`: Distributed Rate Limiter & Cache (Port 6379)

---

## 🧪 Comprehensive Test Suites

### Stylometric Model Training & Calibration
```bash
cd api
python train_stylometric.py
```
*Extracts 12 multi-domain linguistic forensic markers from academic, journalistic, technical, creative, and AI corpora. Employs 5-fold cross-validation (0.97+ ROC-AUC) and saves calibrated weights to `stylometric_rf.joblib`. Automatically pre-baked in Docker builds.*

### Backend Unit & Integration Tests (Pytest — 84 Tests)
```bash
cd api
pytest tests -v
```
Covers:
- Model inference, chunking, and adversarial text sanitization
- Stylometric feature extraction and language guardrails
- Database seeding, user models, and API key lifecycles
- User authentication, JWT issuance, and httpOnly cookie delivery
- CSRF double-submit protection, origin enforcement, and safe method exemption
- Distributed Redis guest quota and rate limiter sliding window
- Quota gate enforcement (HTTP 402) and SaaS plan updates (`/api/saas/update-plan`)

### Frontend Component & Hook Tests (Vitest — 55 Tests)
```bash
cd frontend
npm test -- --run
```
Covers:
- `useDetection` & `useBatchDetection` custom hooks
- `useAuth` login, token persistence, and logout cycles
- `LanguageContext` dynamic English / Romanian i18n switching
- `SingleResultCard`, `CompareCard`, `HighlightedText`, `LinguisticsPanel`, `NavigationTabs`

### End-to-End Browser Tests (Playwright)
```bash
cd frontend
npm run test:e2e
```

---

## 📖 REST API Reference

### 1. Detect Text
`POST /api/detect`

```bash
curl -X POST "http://localhost:8000/api/detect" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your_jwt_token>" \
  -d '{
    "text": "The implementation of distributed systems necessitates robust consensus algorithms.",
    "models": ["v1", "v2"],
    "threshold": 0.5
  }'
```

### 2. Update Plan
`POST /api/saas/update-plan`

```bash
curl -X POST "http://localhost:8000/api/saas/update-plan" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your_jwt_token>" \
  -d '{"plan": "Pro Researcher"}'
```

### 3. Generate Signed PDF Report
`POST /api/generate-pdf`

```bash
curl -X POST "http://localhost:8000/api/generate-pdf" \
  -H "Content-Type: application/json" \
  -d '{
    "result": {
      "model_name": "RoBERTa v2 Calibrated",
      "prob_ai": 0.88,
      "prob_human": 0.12,
      "label": "AI-Generated",
      "text": "Evaluated document text..."
    },
    "filename": "Evaluation_Doc"
  }' --output TextScan_Report.pdf
```

### 4. Public Forensic Document Verification
`GET /api/saas/verify/{doc_hash}`

Public forensic verification endpoint enabling third parties, academic reviewers, and audit teams to verify the authenticity and verdict of an analyzed document using its cryptographic SHA-256 hash without exposing the raw document text (Zero-Retention Privacy Guarantee).

```bash
curl -X GET "http://localhost:8000/api/saas/verify/a1b2c3d4e5f6...64charhash"
```

Response:
```json
{
  "verified": true,
  "found_in_database": true,
  "sha256": "a1b2c3d4e5f6...",
  "verdict": "AI-Generated",
  "prob_ai": 0.88,
  "prob_human": 0.12,
  "model_key": "v2",
  "audit_standard": "RAID-HC3 Certified Forensic Baseline",
  "zero_retention_guarantee": true
}
```

---

## 📜 License & Forensic Guarantees
Developed under the academic forensic baseline standard. Evaluated against the **RAID (Robust AI Detection)** and **HC3 (Human-ChatGPT Comparison Corpus)** benchmarks. Zero user text retention by default.
