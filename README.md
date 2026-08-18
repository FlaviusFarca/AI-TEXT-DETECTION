# TextScan — AI-Generated Text Detection Platform

TextScan is a full-stack linguistic forensics platform designed for detecting artificial text generation. It combines fine-tuned neural models (RoBERTa v1 and v2 on the standardized RAID and HC3 benchmarks) with classical stylometric machine learning (Random Forest on lexical diversity and readability metrics).

## Architecture

- **rontend/**: Next.js 14 App Router, TypeScript, Tailwind CSS, Recharts
- **pi/**: FastAPI backend, PyTorch inference, Stylometric extraction, Cryptographic PDF report generation

## Quick Start

### 1. Backend (FastAPI)
`ash
cd api
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
`

### 2. Frontend (Next.js)
`ash
cd frontend
npm install
npm run dev
`

Open [http://localhost:3000](http://localhost:3000) in your browser.
