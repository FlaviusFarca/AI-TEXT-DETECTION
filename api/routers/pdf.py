import logging
from typing import Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel

from pdf_gen import generate_pdf_report, clean_latin_fallback

logger = logging.getLogger("textscan.routers.pdf")
router = APIRouter(tags=["PDF"])

class PDFRequest(BaseModel):
    result: Dict[str, Any]
    filename: Optional[str] = "Manual_Text_Input"

@router.post("/api/generate-pdf")
async def download_pdf(req: PDFRequest):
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
        raise HTTPException(status_code=500, detail=str(e))