import os
import logging
from typing import Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Response, Request, Depends
from pydantic import BaseModel

import auth
import models_db
from dependencies import get_rate_limit_key
from pdf_gen import generate_pdf_report, clean_latin_fallback

logger = logging.getLogger("textscan.routers.pdf")
router = APIRouter(tags=["PDF"])

class PDFRequest(BaseModel):
    result: Dict[str, Any]
    filename: Optional[str] = "Manual_Text_Input"

@router.post("/api/generate-pdf")
async def download_pdf(
    req: PDFRequest,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
):
    from main import rate_limiter
    rate_key = f"pdf_{get_rate_limit_key(request, user)}"
    if not rate_limiter.check(rate_key):
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded for PDF report generation. Please wait a moment before downloading another report."
        )

    # Protect against memory exhaustion: cap segments to 2,000
    segments = req.result.get("all_segments") or req.result.get("high_ai_segments") or []
    if len(segments) > 2000:
        raise HTTPException(
            status_code=413,
            detail="Payload too large: PDF report generation is limited to 2,000 segments per document."
        )

    try:
        pdf_bytes = generate_pdf_report(req.result)
        raw_fname = clean_latin_fallback(req.filename or "Manual_Text_Input").replace(" ", "_")
        safe_fname = "".join(c for c in raw_fname if c.isalnum() or c in ("-", "_")) or "Manual_Text_Input"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="TextScan_Report_{safe_fname}.pdf"'}
        )
    except Exception as e:
        logger.error("Failed to generate PDF report: %s", e, exc_info=True)
        is_prod = (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"
        err_msg = "Failed to generate PDF report. Please retry." if is_prod else str(e)
        raise HTTPException(status_code=500, detail=err_msg)