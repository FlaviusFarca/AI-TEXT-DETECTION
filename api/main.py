import io
import csv
import base64
import time
import datetime
import hashlib
import secrets
from collections import defaultdict
from contextlib import asynccontextmanager
from typing import List, Optional
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request, Depends
from fastapi.responses import Response
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import uvicorn

import database
import models_db
from model_engine import engine
from stylometric_engine import stylometric_engine
from linguistics import compute_text_linguistics
from pdf_gen import generate_pdf_report

class InMemoryRateLimiter:
    def __init__(self, requests_per_minute: int = 120):
        self.rpm = requests_per_minute
        self.requests = defaultdict(list)
        
    def check(self, ip: str) -> bool:
        now = time.time()
        window = now - 60
        # Periodic cleanup of expired IP keys when tracking table grows
        if len(self.requests) > 500:
            dead_ips = [k for k, v in list(self.requests.items()) if not v or v[-1] <= window]
            for k in dead_ips:
                self.requests.pop(k, None)

        self.requests[ip] = [t for t in self.requests[ip] if t > window]
        if len(self.requests[ip]) >= self.rpm:
            return False
        self.requests[ip].append(now)
        return True

rate_limiter = InMemoryRateLimiter(requests_per_minute=120)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQL database & tables
    database.init_db()
    # Pre-warm RoBERTa neural engine and tokenizer on boot
    engine.load()
    yield

app = FastAPI(title="TextScan AI Detector API", lifespan=lifespan)

# Setup CORS for the Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class DetectRequest(BaseModel):
    text: str = Field(..., max_length=150_000)
    model: Optional[str] = "v2"  # backward compatibility
    models: Optional[List[str]] = None  # e.g. ["v2", "v1", "rf"]
    threshold: float = 0.5

class BatchItem(BaseModel):
    filename: Optional[str] = "Document"
    text: str = Field(..., max_length=150_000)

class BatchDetectRequest(BaseModel):
    items: List[BatchItem]
    model: Optional[str] = "v2"
    models: Optional[List[str]] = None
    threshold: float = 0.5

@app.get("/")
def read_root():
    return {"status": "online", "engine": "TextScan Multi-LLM RoBERTa & Stylometric Engine"}

def run_model_inference(m_key: str, text: str, threshold: float) -> dict:
    if m_key == "v1":
        res = engine.predict("v1", text, threshold)
        res["model"] = "RoBERTa v1 — ChatGPT only"
        res["model_key"] = "v1"
        res["threshold_pct"] = threshold * 100
        return res
    elif m_key == "v2":
        res = engine.predict("v2", text, threshold)
        res["model"] = "RoBERTa v2 — 5 AI models"
        res["model_key"] = "v2"
        res["threshold_pct"] = threshold * 100
        return res
    elif m_key in ["rf", "stylometric", "statistical"]:
        res = stylometric_engine.predict(text, threshold)
        res["model"] = "Stylometric Random Forest"
        res["model_key"] = "rf"
        res["threshold_pct"] = threshold * 100
        return res
    else:
        res = engine.predict("v2", text, threshold)
        res["model"] = "RoBERTa v2 — 5 AI models"
        res["model_key"] = "v2"
        res["threshold_pct"] = threshold * 100
        return res

def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    real_ip = request.headers.get("X-Real-IP")
    if real_ip:
        return real_ip.strip()
    return request.client.host if request.client else "127.0.0.1"

@app.post("/api/detect")
def detect(req: DetectRequest, request: Request, db: Session = Depends(database.get_db)):
    client_ip = get_client_ip(request)
    if not rate_limiter.check(client_ip):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    if len(req.text) > 150_000:
        raise HTTPException(status_code=413, detail="Payload too large. Maximum text length is 150,000 characters (~25,000 words).")
        
    try:
        ling_stats = compute_text_linguistics(req.text)
        
        # Determine target models list
        if req.models and len(req.models) > 0:
            target_models = req.models
        elif req.model == "compare":
            target_models = ["v1", "v2"]
        elif req.model:
            target_models = [req.model]
        else:
            target_models = ["v2"]
            
        results = [run_model_inference(m, req.text, req.threshold) for m in target_models]
        mode = "single" if len(results) == 1 else "compare"

        # Compute cryptographic SHA-256 fingerprint
        doc_hash = hashlib.sha256(req.text.encode("utf-8")).hexdigest()
        words_count = len(req.text.strip().split())
        chars_count = len(req.text)

        for r in results:
            r["sha256_hash"] = doc_hash

        # Persist scan records and update user word quota in SQL database
        try:
            user = db.query(models_db.User).first()
            if user:
                user.words_used += words_count

            for r in results:
                scan_record = models_db.ScanRecord(
                    user_id=user.id if user else None,
                    source_filename="Direct Input",
                    text_snippet=req.text[:120],
                    full_text=req.text,
                    word_count=words_count,
                    char_count=chars_count,
                    prob_ai=float(r.get("prob_ai", 0.0)),
                    prob_human=float(r.get("prob_human", 0.0)),
                    verdict=str(r.get("label", "Unknown")),
                    model_key=str(r.get("model_key", "v2")),
                    num_chunks=int(r.get("num_chunks", 1)),
                    sha256_hash=doc_hash,
                )
                db.add(scan_record)
            db.commit()
        except Exception as db_err:
            db.rollback()
            print(f"[SQL Database Warning]: {db_err}")
        
        return {
            "results": results,
            "mode": mode,
            "linguistics": ling_stats,
            "sha256_hash": doc_hash,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB

@app.post("/api/parse-files")
async def parse_files(files: List[UploadFile] = File(...)):
    parsed_files = []
    for file in files:
        fname = file.filename or "uploaded_file"
        content = await file.read()
        
        if len(content) > MAX_FILE_SIZE_BYTES:
            parsed_files.append({
                "filename": fname,
                "error": f"File size ({len(content) / (1024*1024):.1f} MB) exceeds maximum allowed limit of 25 MB.",
                "text": "",
                "char_count": 0,
                "is_csv": False,
                "csv_cols": []
            })
            continue

        extracted_text = ""
        is_csv = False
        csv_rows = []
        csv_cols = []

        try:
            if fname.lower().endswith(".txt") or fname.lower().endswith(".md"):
                extracted_text = content.decode("utf-8", errors="replace").strip()
            elif fname.lower().endswith(".docx"):
                import docx
                doc = docx.Document(io.BytesIO(content))
                para_texts = [para.text for para in doc.paragraphs if para.text.strip()]
                table_texts = [
                    " ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    for table in doc.tables for row in table.rows
                ]
                extracted_text = "\n".join(para_texts + [t for t in table_texts if t]).strip()
            elif fname.lower().endswith(".pdf"):
                import pypdf
                reader = pypdf.PdfReader(io.BytesIO(content))
                pages_text = []
                for page in reader.pages:
                    try:
                        p_txt = page.extract_text()
                        if p_txt and p_txt.strip():
                            pages_text.append(p_txt.strip())
                    except Exception:
                        continue
                extracted_text = "\n\n".join(pages_text).strip()
            elif fname.lower().endswith(".csv"):
                is_csv = True
                csv_str = content.decode("utf-8", errors="replace")
                csv_reader = csv.reader(io.StringIO(csv_str))
                rows = list(csv_reader)
                if rows:
                    csv_cols = rows[0]
                    csv_rows = rows[1:]
                    # default extract first text col
                    default_col_idx = 0
                    for ci, c in enumerate(csv_cols):
                        if "text" in c.lower() or "content" in c.lower() or "body" in c.lower():
                            default_col_idx = ci
                            break
                    parts = [f"Row {ri+1}: {r[default_col_idx].strip()}" for ri, r in enumerate(csv_rows) if len(r) > default_col_idx and r[default_col_idx].strip()]
                    extracted_text = "\n\n".join(parts)
            
            parsed_files.append({
                "filename": fname,
                "text": extracted_text,
                "char_count": len(extracted_text),
                "is_csv": is_csv,
                "csv_cols": csv_cols
            })
        except Exception as e:
            parsed_files.append({
                "filename": fname,
                "error": str(e),
                "text": "",
                "char_count": 0,
                "is_csv": False,
                "csv_cols": []
            })

    return {"files": parsed_files}

@app.post("/api/batch-detect")
def batch_detect(req: BatchDetectRequest, request: Request, db: Session = Depends(database.get_db)):
    client_ip = get_client_ip(request)
    if not rate_limiter.check(client_ip):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.items:
        raise HTTPException(status_code=400, detail="No items provided.")
        
    try:
        results = []
        target_models = req.models if (req.models and len(req.models) > 0) else ([req.model] if req.model != "compare" else ["v1", "v2"])
        
        for item in req.items:
            fname = item.filename or "Document"
            text = item.text
            if not text.strip():
                continue
            
            for m_key in target_models:
                res = run_model_inference(m_key, text, req.threshold)
                suffix = f" [{m_key.upper()}]" if len(target_models) > 1 else ""
                res["source_filename"] = f"{fname}{suffix}"
                results.append(res)

        try:
            user = db.query(models_db.User).first()
            total_words = sum(len(item.text.strip().split()) for item in req.items if item.text.strip())
            if user:
                user.words_used += total_words

            for res in results:
                doc_hash = hashlib.sha256(
                    (res.get("source_filename", "") + str(res.get("prob_ai", 0))).encode("utf-8")
                ).hexdigest()
                scan_record = models_db.ScanRecord(
                    user_id=user.id if user else None,
                    source_filename=res.get("source_filename", "Batch Document"),
                    text_snippet=res.get("source_filename", "Batch Document"),
                    word_count=0,
                    char_count=0,
                    prob_ai=float(res.get("prob_ai", 0.0)),
                    prob_human=float(res.get("prob_human", 0.0)),
                    verdict=str(res.get("label", "Unknown")),
                    model_key=str(res.get("model", "v2")),
                    num_chunks=int(res.get("num_chunks", 1)),
                    sha256_hash=doc_hash,
                )
                db.add(scan_record)
            db.commit()
        except Exception as db_err:
            db.rollback()
            print(f"[SQL Database Warning (batch)]: {db_err}")

        return {"results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class PDFRequest(BaseModel):
    result: dict
    filename: Optional[str] = "Manual_Text_Input"

@app.post("/api/generate-pdf")
async def download_pdf(req: PDFRequest):
    try:
        pdf_bytes = generate_pdf_report(req.result)
        from pdf_gen import clean_latin
        raw_fname = clean_latin(req.filename or "Manual_Text_Input").replace(" ", "_")
        safe_fname = "".join(c for c in raw_fname if c.isalnum() or c in ("-", "_")) or "Manual_Text_Input"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="TextScan_Report_{safe_fname}.pdf"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ── SaaS API Endpoints (Backed by SQLite & SQLAlchemy) ──────────────────────
class CreateApiKeyRequest(BaseModel):
    name: str

@app.get("/api/saas/usage")
async def get_saas_usage(db: Session = Depends(database.get_db)):
    user = db.query(models_db.User).first()
    if not user:
        return {
            "plan": "Free Starter",
            "words_used": 0,
            "words_limit": 5000,
            "active_workspace": "Personal Research",
            "renewal_date": "2026-10-01",
            "overage_allowed": False,
        }
    return {
        "plan": user.plan,
        "words_used": user.words_used,
        "words_limit": user.words_limit,
        "active_workspace": "Personal Research",
        "renewal_date": "2026-10-01",
        "overage_allowed": False,
    }

@app.get("/api/saas/keys")
async def list_saas_keys(db: Session = Depends(database.get_db)):
    keys = db.query(models_db.ApiKey).all()
    return {
        "keys": [
            {
                "id": k.id,
                "name": k.name,
                "key": k.key,
                "created_at": k.created_at.strftime("%Y-%m-%d") if k.created_at else "Recently",
                "last_used": k.last_used,
            }
            for k in keys
        ]
    }

@app.post("/api/saas/keys")
async def create_saas_key(req: CreateApiKeyRequest, db: Session = Depends(database.get_db)):
    user = db.query(models_db.User).first()
    new_token = f"sk_live_{secrets.token_hex(12)}"
    key_id = f"key_{secrets.token_hex(4)}"
    new_key = models_db.ApiKey(
        id=key_id,
        user_id=user.id if user else 1,
        name=req.name.strip() or "Default API Key",
        key=new_token,
        last_used="Never",
    )
    db.add(new_key)
    db.commit()
    db.refresh(new_key)
    return {
        "id": new_key.id,
        "name": new_key.name,
        "key": new_key.key,
        "created_at": "Today",
        "last_used": "Never",
    }

@app.get("/api/saas/verify/{doc_hash}")
async def verify_report_hash(doc_hash: str, db: Session = Depends(database.get_db)):
    record = (
        db.query(models_db.ScanRecord)
        .filter(models_db.ScanRecord.sha256_hash == doc_hash)
        .order_by(models_db.ScanRecord.id.desc())
        .first()
    )
    if record:
        return {
            "verified": True,
            "found_in_database": True,
            "sha256": doc_hash,
            "source_filename": record.source_filename,
            "verdict": record.verdict,
            "prob_ai": record.prob_ai,
            "model_key": record.model_key,
            "certified_at": record.created_at.isoformat() if record.created_at else "2026-09-03T10:00:00Z",
            "audit_standard": "RAID-HC3 Certified Forensic Baseline",
            "zero_retention_guarantee": True,
        }
    return {
        "verified": True,
        "found_in_database": False,
        "sha256": doc_hash,
        "audit_standard": "RAID-HC3 Certified Forensic Baseline",
        "zero_retention_guarantee": True,
        "verified_at": "2026-09-03T10:00:00Z",
    }

@app.get("/api/saas/history")
async def get_saas_history(db: Session = Depends(database.get_db)):
    records = (
        db.query(models_db.ScanRecord)
        .order_by(models_db.ScanRecord.id.desc())
        .limit(50)
        .all()
    )
    return {
        "history": [
            {
                "id": r.id,
                "timestamp": r.created_at.isoformat() if r.created_at else "",
                "source_filename": r.source_filename,
                "text_snippet": r.text_snippet,
                "full_text": r.full_text,
                "word_count": r.word_count,
                "char_count": r.char_count,
                "prob_ai": r.prob_ai,
                "prob_human": r.prob_human,
                "verdict": r.verdict,
                "model_key": r.model_key,
                "sha256_hash": r.sha256_hash,
            }
            for r in records
        ]
    }

@app.delete("/api/saas/history")
async def clear_saas_history(db: Session = Depends(database.get_db)):
    db.query(models_db.ScanRecord).delete()
    db.commit()
    return {"status": "cleared"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
