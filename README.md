# TextScan — AI Text Detection Studio

Full-stack application for detecting AI-generated text using fine-tuned RoBERTa transformer models. Provides binary classification (Human / AI) with per-sentence attribution, calibrated confidence scoring, linguistic forensics, and cryptographic verification audit trails.

Built as a thesis project evaluating neural approaches to AI text detection across multiple LLM generator families.

---

## Table of Contents

- [Architecture](#architecture)
- [Key Capabilities](#key-capabilities)
- [Detection Models](#detection-models)
- [Benchmark Results](#benchmark-results)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running Locally](#running-locally)
- [Docker Deployment](#docker-deployment)
- [API Reference](#api-reference)
- [Database Schema](#database-schema)
- [Authentication & Security](#authentication--security)
- [Testing](#testing)
- [Frontend Details](#frontend-details)

---

## Architecture

```
┌───────────────────────────┐           ┌───────────────────────────────────────┐
│   Next.js 15 (App Router) │   HTTP    │   FastAPI (Uvicorn ASGI)              │
│   React 19 · TypeScript 5 │──────────▸│                                      │
│   Tailwind CSS 4          │  :3000    │   :8000                               │
│                           │◂──────────│                                      │
│   ┌─────────────────────┐ │           │   ┌──────────────┐ ┌──────────────┐  │
│   │ Text Editor         │ │           │   │ RoBERTa v1   │ │ RoBERTa v2   │  │
│   │ File Upload (Batch) │ │           │   │ (HC3)        │ │ (Multi-Model)│  │
│   │ Model Guide         │ │           │   └──────────────┘ └──────────────┘  │
│   │ Benchmark Metrics   │ │           │   ┌──────────────┐ ┌──────────────┐  │
│   │ Verification Page   │ │           │   │ Linguistics  │ │ PDF Gen      │  │
│   │ History Drawer      │ │           │   │ Engine       │ │ (FPDF2)      │  │
│   └─────────────────────┘ │           │   └──────────────┘ └──────────────┘  │
│                           │           │   ┌──────────────┐ ┌──────────────┐  │
│   Auth: httpOnly cookies  │           │   │ Celery Async │ │ SHA-256      │  │
│   CSRF: double-submit     │           │   │ Task Worker  │ │ Verification │  │
└───────────────────────────┘           │   └──────────────┘ └──────────────┘  │
                                        │   ┌──────────────────────────────────┐│
                                        │   │ SQLite (dev) / PostgreSQL (prod) ││
                                        │   │ Redis (rate limits, task queue)   ││
                                        │   └──────────────────────────────────┘│
                                        └───────────────────────────────────────┘
```

**Local development**: Both servers run locally with SQLite — no external services required beyond the pre-trained model weights.

**Production**: PostgreSQL for persistence, Redis for rate limiting and Celery task queue, Nginx reverse proxy with auto-renewing SSL, containerized via Docker Compose.

---

## Key Capabilities

| Feature | Description |
|---------|-------------|
| Multi-model detection | Run RoBERTa v1, v2, or both simultaneously on the same text |
| Sentence-level attribution | Each sentence receives an individual AI probability with confidence intervals |
| Linguistic forensics | Readability (Flesch, ARI, Gunning Fog), vocabulary diversity (TTR, hapax), burstiness, sentiment |
| Explainable AI attributions | Per-feature directional indicators (lexical diversity, sentence pacing, formal suffix density, syntactic complexity) |
| Batch file processing | Upload PDF, DOCX, TXT, CSV, TSV, Markdown — up to 20 files / 50 MB per request |
| Confidence calibration | Statistical confidence based on probability margin, segment variance, and sample token count (Wilson intervals) |
| PDF audit reports | Forensic PDFs with color-coded sentence markup, Unicode diacritic support, and SHA-256 digest |
| Public verification | Share analysis via `/verify/{hash}` — cryptographic audit record viewable without authentication |
| Async task execution | Long texts processed via Celery (Redis) or in-process background tasks with progress polling |
| JWT authentication | httpOnly cookie sessions with CSRF double-submit protection |
| Google OAuth | Token exchange for single-click sign-in |
| API key management | `sk_live_*` keys stored as SHA-256 hashes — plaintext returned exactly once |
| Stripe billing | Subscription checkout, webhook processing, automatic quota reset on invoice cycles |
| Rate limiting | Sliding window limiter (Redis atomic Lua scripts or in-memory fallback) |
| Data minimization | Raw `full_text` is not stored by default; SHA-256 hashes, authenticated 120-char history snippets, and sentence segments (for `/verify/{hash}` attribution) are persisted and deletable via `/api/saas/history` |
| Bilingual UI | English and Romanian with 200+ translation keys, persisted in localStorage |
| PWA support | Service worker, manifest, offline/online status indicators |
| Adversarial defense | Strips zero-width stealth characters and Cyrillic/Armenian homoglyphs before inference |

---

## Detection Models

### RoBERTa v2 — Multi-Model Classifier (Primary)

- **Architecture**: `roberta-base` (125M parameters, `max_length=128`), fine-tuned for binary sequence classification (3 epochs)
- **Training corpus**: 63,542 balanced samples (31,771 human / 31,771 AI; question-level 80/10/10 split: 50,626 train / 6,400 val / 6,516 test) combining HC3 (ChatGPT) + 4,932 Groq API generations across 5 additional chat/instruct models (Llama 3.3, Llama 4 Scout, Llama 3.1, gpt-oss-20b, gpt-oss-120b)
- **In-domain accuracy**: 99.62% (6,516 multi-model test samples)
- **Held-out cross-model accuracy**: 88.49% on unseen NVIDIA Nemotron (`nemotron-3-super-120b-a12b`, 139 AI + 139 human; ROC-AUC 0.9841)
- **External RAID validation**: 88.09% mean accuracy across 10 unseen generators (zero RAID texts in training); 1.4% human FPR (7/500)
- **HuggingFace**: `FlaviusA/roberta-v2-ai-detector`

### RoBERTa v1 — ChatGPT Specialist

- **Architecture**: `roberta-base` (125M parameters, `max_length=128`), fine-tuned for binary sequence classification (2 epochs)
- **Training corpus**: HC3 (Human ChatGPT Comparison Corpus) — 53,678 balanced samples (stratified 80/10/10 split: 42,947 train / 5,363 val / 5,368 test), ChatGPT outputs only
- **In-domain accuracy**: 99.91% (5,368 HC3 test samples)
- **Cross-model accuracy**: 25.96% on held-out `gpt-oss-20b` (limited generalization outside ChatGPT)
- **HuggingFace**: `FlaviusA/roberta-v1-ai-detector`

### Inference Pipeline

1. **Adversarial sanitization** — strip zero-width characters, normalize homoglyphs
2. **Sentence chunking** — split on `.!?` and paragraph boundaries, respecting 128-token windows
3. **Technical data filtering** — flag code/JSON/numeric content as non-prose (`is_data: true`)
4. **Adaptive batching** — dynamic batch size (8 for >24 chunks, 16 otherwise)
5. **Softmax classification** — per-chunk `[human, ai]` probabilities
6. **Token-weighted aggregation** — weighted average across all chunks
7. **Verdict labeling** — AI-Generated (≥ threshold), Human-Written (< threshold), Mixed Origin (≥1 high-AI segment + ≥15% AI tokens)
8. **Confidence intervals** — 95% Wilson/Wald intervals based on segment SEM
9. **CUDA OOM recovery** — automatic fallback to CPU on GPU memory exhaustion, then restore

---

## Benchmark Results

Per-generator external validation on the RAID benchmark (500 AI + 500 human samples per generator; zero RAID texts in training) using RoBERTa v2:

| Generator | Accuracy | Precision | Recall | F1 |
|-----------|----------|-----------|--------|-----|
| ChatGPT *(in-domain)* | 99.20% | 98.62% | 99.80% | 99.20% |
| Llama-chat | 99.00% | 98.61% | 99.40% | 99.00% |
| GPT-3 | 98.70% | 98.60% | 98.80% | 98.70% |
| Mistral-chat | 96.90% | 98.55% | 95.20% | 96.85% |
| Cohere-chat | 96.80% | 98.55% | 95.00% | 96.74% |
| GPT-4 | 96.10% | 98.53% | 93.60% | 96.00% |
| MPT-chat | 93.70% | 98.45% | 88.80% | 93.38% |
| Cohere | 90.00% | 98.31% | 81.40% | 89.06% |
| GPT-2 | 86.40% | 98.15% | 74.20% | 84.51% |
| MPT | 62.00% | 94.78% | 25.40% | 40.06% |
| Mistral | 61.30% | 94.49% | 24.40% | 38.28% |

Mean cross-model accuracy across the 10 unseen generators (excluding ChatGPT) is **88.09%**. Chat-tuned models (7/11) are detected with F1 > 93%, while base models without chat/RLHF alignment (MPT, Mistral) show lower recall.

---

## Tech Stack

### Backend

| Component | Technology |
|-----------|------------|
| Web framework | FastAPI 0.110+ · Uvicorn ASGI |
| ML inference | PyTorch 2.2+ · HuggingFace Transformers 4.40+ |
| Linguistics | textstat · TextBlob · langdetect |
| Database | SQLAlchemy 2.0 (SQLite dev / PostgreSQL prod) |
| Migrations | Alembic with batch mode (SQLite + PostgreSQL) |
| Cache & queue | Redis 5+ (rate limiting, Celery broker, task store) |
| Background tasks | Celery 5.3+ with Redis backend |
| Authentication | PyJWT (HS256) · bcrypt (12 rounds) |
| Payments | Stripe (checkout sessions, webhooks, subscriptions) |
| File parsing | pypdf (PDF) · python-docx (DOCX) · magic byte validation |
| PDF generation | FPDF2 with Unicode TrueType font discovery |
| Monitoring | Sentry SDK (optional) |
| Email | SMTP with HTML/plaintext templates (password reset) |

### Frontend

| Component | Technology |
|-----------|------------|
| Framework | Next.js 15 (App Router, standalone output) |
| UI library | React 19 |
| Styling | Tailwind CSS 4 with custom design tokens |
| Typography | Inter · Plus Jakarta Sans · JetBrains Mono |
| Icons | Lucide React |
| Charts | Recharts 3 |
| HTTP client | Axios with CSRF interceptor and ephemeral API key injection |
| Testing | Vitest + React Testing Library + Playwright E2E |
| Language | TypeScript 5 (strict mode) |
| PWA | Service worker registration with offline/online banners |

---

## Project Structure

```
AI_Detector_App/
├── api/                              # FastAPI backend
│   ├── main.py                       # App entry, lifespan, CSRF middleware, detection pipeline
│   ├── model_engine.py               # RoBERTa inference with adversarial defense & CUDA recovery
│   ├── linguistics.py                # Readability, vocabulary, sentiment, feature attributions
│   ├── pdf_gen.py                    # FPDF2 forensic PDF reports with Unicode support
│   ├── auth.py                       # JWT tokens, bcrypt hashing, password reset JTIs
│   ├── database.py                   # SQLAlchemy engine, Alembic runner, dev seeding
│   ├── models_db.py                  # ORM models (User, ApiKey, ScanRecord, PasswordResetJti)
│   ├── dependencies.py               # IP extraction, quota consumption, rate limit keys
│   ├── celery_app.py                 # Celery configuration (Redis broker)
│   ├── tasks.py                      # Async background detection tasks
│   ├── routers/
│   │   ├── auth.py                   # /api/auth/* — login, register, password reset, profile
│   │   ├── detect.py                 # /api/detect, /api/tasks/*, /api/batch-detect
│   │   ├── files.py                  # /api/parse-files — PDF/DOCX/TXT/CSV extraction
│   │   ├── pdf.py                    # /api/generate-pdf
│   │   └── saas.py                   # /api/saas/* — keys, billing, history, verification
│   ├── services/
│   │   ├── rate_limiter.py           # Redis atomic Lua + in-memory sliding window
│   │   ├── task_store.py             # Redis/in-memory task status storage
│   │   ├── model_loader.py           # Lazy HuggingFace model loader (local + remote)
│   │   ├── chunker.py               # Sentence-aware sliding window tokenizer
│   │   ├── text_processor.py         # Adversarial sanitization (zero-width, homoglyphs)
│   │   ├── stylometry.py            # Linguistic metrics & syllable extraction
│   │   └── email.py                  # SMTP password reset emails
│   ├── migrations/                   # Alembic (2 versions: initial + password reset/Stripe)
│   ├── tests/                        # 9 test modules, 116 tests
│   ├── .env / .env.example           # Environment configuration
│   ├── Dockerfile                    # Production container (python:3.11-slim)
│   └── requirements.txt             # 32 Python dependencies
│
├── frontend/                         # Next.js 15 frontend
│   ├── src/app/
│   │   ├── page.tsx                  # Main application page (state orchestrator)
│   │   ├── layout.tsx                # Root layout, SEO metadata, JSON-LD, font loading
│   │   ├── types.ts                  # TypeScript interfaces (11 types)
│   │   ├── error.tsx                 # Error boundary
│   │   ├── components/
│   │   │   ├── text-tab/             # Text analysis workspace (8 components)
│   │   │   ├── file-tab/             # Batch upload (4 components)
│   │   │   ├── guide-tab/            # Model guide & scenario recommendations
│   │   │   ├── metrics-tab/          # RAID benchmark table & F1 chart
│   │   │   ├── saas/                 # Auth, pricing, API keys, sharing (5 components)
│   │   │   ├── common/               # Model selector
│   │   │   ├── layout/               # App shell with navbar, footer, cookie notice
│   │   │   └── pwa/                  # Service worker registration
│   │   ├── context/                  # Auth, Language, Quota, Toast providers
│   │   ├── hooks/                    # useDetection, useAnalysisHistory, useBatchDetection, useFocusTrap, useMounted
│   │   ├── services/api.ts           # Axios client with CSRF + ephemeral API key
│   │   ├── utils/                    # Confidence scoring, verdict colors, asset paths
│   │   ├── constants/                # Config thresholds, benchmark data, sample texts
│   │   ├── verify/[hash]/            # Public SHA-256 verification page
│   │   ├── privacy/                  # GDPR-compliant privacy policy
│   │   ├── terms/                    # Terms of service
│   │   └── __tests__/                # 15 test files, 63 unit/integration tests
│   ├── e2e/                          # 5 Playwright E2E test specs
│   ├── public/brand/                 # 21 custom brand assets
│   ├── Dockerfile                    # Multi-stage production build (node:20-alpine)
│   └── package.json
│
├── docker-compose.yml                # Dev: Postgres, Redis, migration, backend, frontend, Nginx
├── docker-compose.prod.yml           # Prod: + Celery worker, Certbot SSL renewal
├── start_local.ps1                   # One-command local startup (kills ports, health polls)
├── stop_local.ps1                    # Graceful shutdown
└── README.md
```

Model weights (~475 MB each, SafeTensors format):
```
roberta2/    # RoBERTa v1 — HC3 fine-tuned
roberta3/    # RoBERTa v2 — HC3 + 5 Groq LLMs fine-tuned
```

---

## Prerequisites

- **Python 3.10+** with pip
- **Node.js 18+** with npm
- **~1 GB disk** for model weights
- **GPU (optional)**: CUDA-compatible GPU for faster inference; falls back to CPU automatically

For production: Docker, Docker Compose, PostgreSQL 16, Redis 7.

---

## Installation

### 1. Clone and install backend

```bash
git clone <repository-url>
cd AI_Detector_App/api
pip install -r requirements.txt
```

### 2. Install frontend

```bash
cd ../frontend
npm install
```

### 3. Place model weights

Download the fine-tuned models from HuggingFace or copy locally:

```
../roberta2/    # v1 — HC3 specialist
../roberta3/    # v2 — Multi-model (HC3 + 5 Groq LLMs)
```

Each directory must contain `config.json`, `model.safetensors`, `tokenizer.json`, `tokenizer_config.json`.

Models are also available on HuggingFace and will be downloaded automatically in Docker builds:
- `FlaviusA/roberta-v1-ai-detector`
- `FlaviusA/roberta-v2-ai-detector`

### 4. Initialize the database

```bash
cd ../api
alembic upgrade head
```

---

## Running Locally

### Quick start (PowerShell)

```powershell
powershell -ExecutionPolicy Bypass -File .\start_local.ps1
```

This script: kills existing processes on ports 8000/3000 → starts the backend → polls `/health` until models are ready → starts the frontend → polls until HTTP 200.

### Manual start

**Terminal 1 — Backend:**
```bash
cd api
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

| Service | URL |
|---------|-----|
| Application | http://localhost:3000 |
| API | http://127.0.0.1:8000 |
| Swagger docs | http://127.0.0.1:8000/docs |

### Shutdown

```powershell
powershell -ExecutionPolicy Bypass -File .\stop_local.ps1
```

---

## Docker Deployment

### Development

```bash
cp api/.env.example api/.env
# Edit .env with your POSTGRES_PASSWORD and JWT_SECRET
docker compose up --build
```

Services: PostgreSQL 16, Redis 7, Alembic migration runner, FastAPI backend, Next.js frontend, Nginx reverse proxy.

### Production

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Adds: Celery worker for background tasks, Certbot for automatic SSL certificate renewal (every 12 hours), Redis persistence with memory limits, Nginx SSL termination.

---

## API Reference

### Detection

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/detect` | Synchronous single-text detection |
| `POST` | `/api/tasks/detect` | Async detection (returns `task_id` for polling) |
| `GET` | `/api/tasks/{taskId}` | Poll async task progress (0–100%) |
| `POST` | `/api/batch-detect` | Batch detection (up to 50 documents) |
| `POST` | `/api/parse-files` | Extract text from uploaded files |
| `POST` | `/api/generate-pdf` | Generate forensic PDF audit report |

#### `POST /api/detect`

```json
// Request
{ "text": "Text to analyze...", "models": ["v2", "v1"], "threshold": 0.5 }

// Response
{
  "results": [{
    "model_key": "v2",
    "model": "RoBERTa v2 — Multi-Model",
    "label": "AI-Generated",
    "prob_ai": 92.5,
    "prob_human": 7.5,
    "num_chunks": 3,
    "sha256_hash": "a1b2c3...",
    "inference_time_ms": 187,
    "confidence_interval": { "lower": 88.2, "upper": 96.8, "margin_of_error": 4.3 },
    "all_segments": [
      { "text": "First sentence.", "ai_prob": 95.0, "is_data": false }
    ]
  }],
  "linguistics": {
    "readability": { "flesch_kincaid": 12.3, "flesch_ease": 42.1, "ari": 14.2 },
    "vocabulary": { "ttr": 0.72, "hapax_ratio": 0.45 },
    "burstiness": 0.34,
    "sentiment": "Neutral",
    "feature_attributions": [
      { "feature": "Lexical Diversity (TTR)", "value": 0.72, "direction": "human", "impact": "High" }
    ],
    "language_info": { "language": "English", "is_english": true }
  }
}
```

### File Upload Constraints

- Max file size: 25 MB per file
- Max files: 20 per request
- Max cumulative payload: 50 MB
- Max PDF pages: 100
- Supported formats: PDF, DOCX, TXT, CSV, TSV, Markdown
- Magic byte validation: `%PDF` for PDFs, `PK\x03\x04` for DOCX

### Verification

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/saas/verify/{hash}` | Retrieve verification record by SHA-256 |

### Authentication

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/auth/register` | Create account |
| `POST` | `/api/auth/login` | Login → httpOnly session cookie |
| `POST` | `/api/auth/logout` | Clear session |
| `GET` | `/api/auth/me` | Current user profile |
| `POST` | `/api/auth/change-password` | Update password |
| `POST` | `/api/auth/reset-password-request` | Send reset email |
| `POST` | `/api/auth/reset-password-confirm` | Consume reset token (single-use JTI) |
| `GET` | `/api/auth/csrf-token` | Fetch CSRF cookie |

### API Keys & Billing

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/saas/usage` | Plan info, words used/limit |
| `POST` | `/api/saas/keys` | Generate API key (`sk_live_*`) |
| `GET` | `/api/saas/keys` | List keys (masked) |
| `DELETE` | `/api/saas/keys/{key_id}` | Revoke key |
| `POST` | `/api/saas/update-plan` | Upgrade/downgrade subscription |
| `POST` | `/api/saas/create-checkout-session` | Stripe checkout session |
| `POST` | `/api/saas/stripe-webhook` | Stripe event handler |
| `GET` | `/api/saas/history` | Last 50 scan records |
| `DELETE` | `/api/saas/history/{scan_id}` | Delete individual scan |

### Health

```
GET /health → { "status": "healthy", "database": "up", "redis": "connected", "models": "ready" }
```

Returns `503` if any component is unhealthy.

---

## Database Schema

Four tables managed by SQLAlchemy + Alembic:

**`users`** — registered accounts

| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | Auto-increment |
| email | VARCHAR(255) | Unique, indexed |
| full_name | VARCHAR(255) | |
| password_hash | VARCHAR(255) | bcrypt, nullable (OAuth users) |
| role | VARCHAR(50) | `user` (default) |
| plan | VARCHAR(50) | `Free Starter` / `Pro Researcher` / `Institutional & Lab` |
| words_used | INTEGER | Current period usage |
| words_limit | INTEGER | Default 5,000 |
| stripe_subscription_id | VARCHAR(255) | Nullable |
| password_changed_at | DATETIME | Token invalidation timestamp |
| created_at | DATETIME | UTC |

**`api_keys`** — programmatic access

| Column | Type | Notes |
|--------|------|-------|
| id | VARCHAR(50) PK | UUID |
| user_id | INTEGER FK | CASCADE delete |
| name | VARCHAR(255) | User label |
| key_hash | VARCHAR(64) | SHA-256 (unique, indexed) |
| key_prefix | VARCHAR(20) | Display prefix (`sk_live_4f8a...`) |
| created_at | DATETIME | |
| last_used | VARCHAR(100) | Throttled updates (every 5 min) |

**`scan_records`** — analysis audit trail

| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | |
| user_id | INTEGER FK | Nullable (guest scans) |
| text_snippet | TEXT | First 120 chars (authenticated) or `[Anonymous Evaluation - N words]` (guest) |
| full_text | TEXT | Nullable (not stored unless `STORE_FULL_TEXT_ENABLED=true`) |
| segments_json | TEXT | JSON per-sentence attribution chunks (stored on `/api/detect` for `/verify/{hash}` display; not stored on `/api/batch-detect`) |
| prob_ai / prob_human | FLOAT | |
| verdict | VARCHAR(50) | |
| model_key | VARCHAR(50) | |
| sha256_hash | VARCHAR(64) | Indexed |
| word_count | INTEGER | |
| created_at | DATETIME | UTC |

**`password_reset_jtis`** — single-use reset tokens

| Column | Type | Notes |
|--------|------|-------|
| jti | VARCHAR(64) PK | JWT ID |
| user_id | INTEGER FK | CASCADE |
| created_at | DATETIME | |
| used_at | DATETIME | Nullable (null = unused) |

---

## Authentication & Security

### Authentication Flow

- **Session cookies**: `httpOnly` `access_token` cookie set on login/register
- **JWT**: HS256-signed tokens with `sub`, `id`, `iat`, `exp` claims (configurable expiry)
- **Password hashing**: bcrypt with 12 rounds + constant-time dummy hash on non-existent users (defeats timing attacks)
- **Token invalidation**: Checks `password_changed_at` to reject tokens issued before a password change
- **Password reset**: Single-use JTI tokens with atomic DB claim to prevent TOCTOU race conditions

### CSRF Protection

- Double-submit cookie pattern on mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`)
- Verifies `Origin`/`Referer` header against allowed CORS origins
- Falls back to `X-CSRF-Token` header vs `csrf_token` cookie comparison using `secrets.compare_digest`
- Exempt: login, register endpoints; requests using `Authorization` header or `X-API-Key`

### API Keys

- Generated as `sk_live_<24 hex chars>` — plaintext returned exactly once
- Stored as SHA-256 hash in database — zero plaintext persistence
- Rate limit keys use SHA-256 digests (never expose raw keys in Redis)

### Rate Limiting

- Sliding window algorithm
- Redis: atomic Lua scripts for distributed consistency
- In-memory fallback: per-process dict-based (development)
- Guest word quota: daily IP-based allowance (1,500 words on free tier)
- Registered user quota: atomic `UPDATE ... WHERE words_used + count <= words_limit` (race-condition safe)
- Automatic word quota refund on inference failure

### Network Security

- **IP extraction**: Right-to-left traversal of `X-Forwarded-For`, trusting only proxies in `TRUSTED_PROXIES` or RFC 1918 subnets
- **Content Security Policy**: Strict CSP headers (Next.js middleware)
- **Anti-clickjacking**: `X-Frame-Options: DENY`, `frame-ancestors 'none'`
- **Production guards**: Redis required (prevents per-worker quota circumvention), SQLite rejected, dev seeding disabled, Stripe webhook secret validated

---

## Testing

### Backend (pytest) — 116 tests across 9 modules

```bash
cd api
python -m pytest tests -v
```

| Module | Tests | Covers |
|--------|-------|--------|
| `test_api_endpoints.py` | 43 | Detection, file parsing, PDF gen, quota enforcement, Stripe billing, health |
| `test_rate_limiter.py` | 21 | Sliding window, Redis Lua, guest quota, refund, production Redis guard |
| `test_auth.py` | 17 | Registration, login, cookies, tokens, timing attack mitigation, password reset JTIs |
| `test_model_engine.py` | 8 | Technical data filtering, chunking, homoglyph sanitization, weighted aggregation |
| `test_background_tasks.py` | 7 | Task creation, polling, ownership verification, Redis/memory fallback |
| `test_database.py` | 7 | Seeding, API key storage, scan records, production safeguards |
| `test_csrf.py` | 6 | Double-submit validation, origin checks, Bearer exemption |
| `test_linguistics.py` | 4 | Metric computation, edge cases, language detection |
| `test_stylometric_engine.py` | 3 | Legacy backend stylometric feature extraction and classification |

All heavy dependencies (PyTorch, Transformers) are mocked via `conftest.py` monkeypatches for sub-second test execution. Tests use in-memory SQLite with automatic isolation of rate limiters and task stores.

### Frontend (Vitest) — 63 tests across 15 files

```bash
cd frontend
npm test
```

Covers: detection hook (sync + async polling), analysis history (sessionStorage + backend sync), auth context (login, register, session restore), batch detection (upload, export), focus trap (Tab cycling, Escape), result cards (confidence, verdicts, PDF/share), highlighted text, linguistics panel, navigation tabs (ARIA, keyboard), language switching, pricing tiers, API key management, file upload, and verification page.

### E2E (Playwright) — 5 test specs

```bash
cd frontend
npm run test:e2e
```

Covers: accessibility audit & i18n switching, batch file upload flow, text detection & highlighting, deep-linking & modal interactions, SaaS registration & API key generation.

---

## Frontend Details

### State Management

React Context for cross-cutting concerns, custom hooks for feature logic:
- **Contexts**: `AuthProvider` (JWT session), `LanguageProvider` (i18n), `QuotaProvider` (word usage refresh), `ToastProvider` (notifications)
- **Hooks**: `useDetection` (sync/async inference, draft autosave), `useAnalysisHistory` (dual sessionStorage + server sync), `useBatchDetection` (multi-file processing, CSV/TXT export), `useFocusTrap` (WCAG 2.1 AA modal trapping)

### Workspace Tabs

1. **Text** — Editor with model selector, threshold slider, word/char/token counters, sample corpus buttons, keyboard shortcut (`Ctrl+Enter`)
2. **File Upload** — Drag-and-drop zone with queue table, batch detection, result filtering, CSV/TXT/PDF exports
3. **Model Guide** — Architecture comparison matrix, scenario-based recommendations, methodological guardrails
4. **Metrics** — RAID benchmark table and Recharts F1 bar chart across 11 generators

### Inspector Panel

Side panel activated after detection with three views:
- **Overview** — Result cards with verdict, AI probability, confidence rating, progress bar, PDF export, share
- **Sentences** — Interactive highlighted text with per-sentence probability on hover
- **Linguistics** — Readability scores, vocabulary metrics, sentiment, feature attributions

### Verification Page

`/verify/{hash}` — public page displaying verdict, highlighted text with sentence attribution, model used, timestamp, and SHA-256 cryptographic audit record. Falls back to `sessionStorage` cache if server record is unavailable.

### Subscription Tiers

| Plan | Word Limit | Price |
|------|-----------|-------|
| Free Starter | 5,000 words/month | Free |
| Pro Researcher | 150,000 words/month | \$19/month |
| Institutional & Lab | 2,000,000 words/month | \$99/month |

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `ENVIRONMENT` | `development` | `development` or `production` |
| `DATABASE_URL` | `sqlite:///./textscan.db` | PostgreSQL URL for production |
| `JWT_SECRET` | dev placeholder | Token signing key (≥32 chars in prod) |
| `REDIS_URL` | *(empty)* | Redis connection URL |
| `CORS_ORIGINS` | `localhost:3000` | Comma-separated allowed origins |
| `STRIPE_SECRET_KEY` | *(empty)* | Stripe API key |
| `STRIPE_WEBHOOK_SECRET` | *(empty)* | Stripe webhook signing secret |
| `SENTRY_DSN` | *(empty)* | Sentry error tracking |
| `MODEL_V1_PATH` | auto-resolved | Custom path to RoBERTa v1 weights |
| `MODEL_V2_PATH` | auto-resolved | Custom path to RoBERTa v2 weights |
| `ENABLE_DEV_AUTO_SEED` | `false` | Seed developer account on startup |
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:8000` | Frontend API base URL |

---

## License

Developed as a thesis project. See the repository for licensing details.
