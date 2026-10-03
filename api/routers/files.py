import os
import io
import csv
import logging
from typing import List, Optional
from fastapi import APIRouter, UploadFile, File, Request, HTTPException, Depends
from sqlalchemy.orm import Session

import database
import auth
import models_db
from dependencies import get_rate_limit_key

logger = logging.getLogger("textscan.routers.files")
router = APIRouter(prefix="/api", tags=["Files"])

MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB per single file
MAX_FILES_PER_REQUEST = 20               # Maximum 20 files per upload batch
MAX_CUMULATIVE_BATCH_BYTES = 50 * 1024 * 1024  # 50 MB cumulative payload ceiling
MAX_CUMULATIVE_WORDS = 50000              # Cap cumulative parsed words to prevent resource exhaustion
MAX_PDF_PAGES = 100                      # Cap PDF page processing to prevent CPU starvation / DoS

@router.post("/parse-files")
async def parse_files(
    request: Request,
    files: List[UploadFile] = File(...),
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    from main import rate_limiter
    rate_key = f"parse_{get_rate_limit_key(request, user)}"
    if not rate_limiter.check(rate_key):
        raise HTTPException(
            status_code=429,
            detail="Too many document parsing requests. Please wait before submitting more files."
        )

    if not files:
        raise HTTPException(status_code=400, detail="No files provided in upload payload.")

    if len(files) > MAX_FILES_PER_REQUEST:
        raise HTTPException(
            status_code=400,
            detail=f"Too many files in upload batch: received {len(files)}, maximum allowed limit is {MAX_FILES_PER_REQUEST} files per request."
        )

    # Validate caller word quota allowance to prevent unmetered text extraction abuse
    if user:
        user_record = db.query(models_db.User).filter(models_db.User.id == user.id).with_for_update().first()
        active_user = user_record or user
        if active_user.words_used >= active_user.words_limit:
            raise HTTPException(
                status_code=402,
                detail=f"Word quota limit reached: account used {active_user.words_used:,} of {active_user.words_limit:,} words allowance. Please upgrade your plan in the Pricing modal."
            )
        remaining_quota = max(0, active_user.words_limit - active_user.words_used)
    else:
        from main import guest_quota_limiter
        from dependencies import get_client_ip
        client_ip = get_client_ip(request)
        remaining_quota = guest_quota_limiter.get_remaining(client_ip)
        if remaining_quota <= 0:
            raise HTTPException(
                status_code=402,
                detail=f"Guest daily word quota of {guest_quota_limiter.daily_limit:,} words exceeded for IP {client_ip}. Please register for a free account or upgrade."
            )

    effective_word_ceiling = min(MAX_CUMULATIVE_WORDS, remaining_quota)
    parsed_files = []
    total_batch_bytes = 0
    total_batch_words = 0

    for file in files:
        fname = file.filename or "uploaded_file"
        content = await file.read()
        total_batch_bytes += len(content)

        if total_batch_bytes > MAX_CUMULATIVE_BATCH_BYTES:
            parsed_files.append({
                "filename": fname,
                "error": f"Cumulative upload batch size exceeds maximum allowed limit of 50 MB.",
                "text": "",
                "char_count": 0,
                "is_csv": False,
                "csv_cols": []
            })
            continue
        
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

        ext = fname.split(".")[-1].lower() if "." in fname else ""
        extracted_text = ""
        error = None
        is_csv = False
        csv_cols = []
        truncated = False

        try:
            if ext == "pdf":
                if not content.startswith(b"%PDF"):
                    error = "Invalid PDF file: Missing standard %PDF file signature."
                else:
                    from pypdf import PdfReader
                    reader = PdfReader(io.BytesIO(content))
                    pages_text = []
                    total_pages = len(reader.pages)
                    for idx, page in enumerate(reader.pages[:MAX_PDF_PAGES]):
                        pt = page.extract_text() or ""
                        if pt.strip():
                            pages_text.append(pt.strip())
                    if total_pages > MAX_PDF_PAGES:
                        truncated = True
                        pages_text.append(f"\n[Note: Document sampling capped at first {MAX_PDF_PAGES} pages of {total_pages}]")
                    extracted_text = "\n\n".join(pages_text)
                    if not extracted_text.strip():
                        error = "No digital text layer found in this PDF document. The file appears to be scanned or image-based; TextScan requires a selectable digital text layer (OCR pre-processing required)."

            elif ext == "docx":
                if not content.startswith(b"PK\x03\x04"):
                    error = "Invalid DOCX file: Missing standard Office Open XML file signature."
                else:
                    import docx
                    doc = docx.Document(io.BytesIO(content))
                    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
                    for table in doc.tables:
                        for row in table.rows:
                            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                            if row_text:
                                paragraphs.append(row_text)
                    extracted_text = "\n\n".join(paragraphs)
                    if not extracted_text.strip():
                        error = "No readable text could be extracted from this Word document. Please ensure it contains textual paragraphs or tables."

            elif ext in ["txt", "csv", "md", "tsv"]:
                decoded = None
                for enc in ["utf-8", "latin-1", "cp1252", "iso-8859-1"]:
                    try:
                        decoded = content.decode(enc)
                        break
                    except (UnicodeDecodeError, LookupError):
                        continue

                if decoded is None:
                    error = "Could not decode text file using supported character encodings (UTF-8, Latin-1)."
                else:
                    if ext in ["csv", "tsv"]:
                        is_csv = True
                        delimiter = "\t" if ext == "tsv" else ","
                        reader = csv.reader(io.StringIO(decoded), delimiter=delimiter)
                        rows = list(reader)
                        if rows:
                            csv_cols = rows[0]
                            csv_rows = rows[1:]
                            # Check if specific text columns exist, or concatenate all valid text columns
                            text_col_indices = [
                                ci for ci, c in enumerate(csv_cols)
                                if any(k in c.lower() for k in ["text", "content", "body", "message", "comment", "review", "input"])
                            ]
                            if not text_col_indices:
                                text_col_indices = list(range(len(csv_cols)))
                            
                            parts = []
                            for ri, r in enumerate(csv_rows):
                                row_cells = [r[ci].strip() for ci in text_col_indices if len(r) > ci and r[ci].strip()]
                                if row_cells:
                                    parts.append(f"Row {ri+1}: {' | '.join(row_cells)}")
                            extracted_text = "\n\n".join(parts)
                    else:
                        extracted_text = decoded
            else:
                error = f"Unsupported file extension: .{ext}. Supported formats are .pdf, .docx, .txt, .csv, .md."

        except Exception as e:
            logger.error("Error parsing file %s: %s", fname, e, exc_info=True)
            is_prod = (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"
            error = "Failed to extract text from document." if is_prod else f"Failed to extract text: {str(e)}"

        final_text = extracted_text.strip() if extracted_text else ""
        if final_text and not error:
            words = final_text.split()
            word_count = len(words)
            if total_batch_words + word_count > effective_word_ceiling:
                allowed_words = max(0, effective_word_ceiling - total_batch_words)
                if allowed_words > 0:
                    final_text = " ".join(words[:allowed_words]) + f"\n\n[Note: Batch processing capped at {effective_word_ceiling} available words quota]"
                    total_batch_words = effective_word_ceiling
                    truncated = True
                else:
                    final_text = ""
                    error = f"Word quota limit ({effective_word_ceiling} words) reached based on account allowance. Content omitted."
                    truncated = True
            else:
                total_batch_words += word_count

        item_dict = {
            "filename": fname,
            "text": final_text,
            "char_count": len(final_text),
            "is_csv": is_csv,
            "csv_cols": csv_cols,
            "truncated": truncated
        }
        if error:
            item_dict["error"] = error
        parsed_files.append(item_dict)

    return {"files": parsed_files}