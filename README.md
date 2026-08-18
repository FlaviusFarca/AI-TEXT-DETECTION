# TextScan — AI-Generated Text Detection Platform

TextScan is a full-stack linguistic forensics platform designed for detecting artificial text generation. It combines fine-tuned neural models (RoBERTa v1 and v2 evaluated on the standardized RAID and HC3 benchmarks) with classical stylometric machine learning (Random Forest on lexical diversity and readability metrics).

## Architecture

- **frontend/**: Next.js 14 App Router, TypeScript, Tailwind CSS, Vitest + React Testing Library, Recharts
- **api/**: FastAPI backend, PyTorch neural inference, Token-length weighted aggregation, Stylometric feature extraction, Signed PDF report generation

## Quick Start

### 1. Backend (FastAPI)
```bash
cd api
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Automated Test Suites

### Backend Unit & Integration Tests (pytest)
```bash
cd api
pytest tests -v
```

### Frontend Component Tests (Vitest)
```bash
cd frontend
npm test
```
