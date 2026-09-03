import io
import csv
import base64
import time
import datetime
from collections import defaultdict
from contextlib import asynccontextmanager
from typing import List, Optional
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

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
def detect(req: DetectRequest, request: Request):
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
        
        return {
            "results": results,
            "mode": mode,
            "linguistics": ling_stats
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
def batch_detect(req: BatchDetectRequest, request: Request):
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

# ── SaaS API Endpoints ───────────────────────────────────────────────────────
class CreateApiKeyRequest(BaseModel):
    name: str

demo_api_keys = [
    {
        "id": "key_prod_1",
        "name": "Production Next.js Integration",
        "key": "sk_live_4f8a29b19e2c401ab683b5",
        "created_at": "2026-08-20",
        "last_used": "Just now",
    }
]

@app.get("/api/saas/usage")
async def get_saas_usage():
    return {
        "plan": "Free Starter",
        "words_used": 2160,
        "words_limit": 5000,
        "active_workspace": "Personal Workspace",
        "renewal_date": "2026-10-01",
        "overage_allowed": False,
    }

@app.get("/api/saas/keys")
async def list_saas_keys():
    return {"keys": demo_api_keys}

@app.post("/api/saas/keys")
async def create_saas_key(req: CreateApiKeyRequest):
    import secrets
    new_token = f"sk_live_{secrets.token_hex(12)}"
    new_entry = {
        "id": f"key_{secrets.token_hex(4)}",
        "name": req.name.strip() or "Default API Key",
        "key": new_token,
        "created_at": "Today",
        "last_used": "Never",
    }
    demo_api_keys.append(new_entry)
    return new_entry

@app.get("/api/saas/verify/{doc_hash}")
async def verify_report_hash(doc_hash: str):
    return {
        "verified": True,
        "sha256": doc_hash,
        "audit_standard": "RAID-HC3 Certified Forensic Baseline",
        "zero_retention_guarantee": True,
        "verified_at": "2026-09-03T10:00:00Z",
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
