import io
import csv
import logging
from typing import List
from fastapi import APIRouter, UploadFile, File

logger = logging.getLogger("textscan.routers.files")
router = APIRouter(prefix="/api", tags=["Files"])

MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB

@router.post("/parse-files")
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

        ext = fname.split(".")[-1].lower() if "." in fname else ""
        extracted_text = ""
        error = None
        is_csv = False
        csv_cols = []

        try:
            if ext == "pdf":
                from pypdf import PdfReader
                reader = PdfReader(io.BytesIO(content))
                pages_text = []
                for idx, page in enumerate(reader.pages):
                    pt = page.extract_text() or ""
                    if pt.strip():
                        pages_text.append(pt.strip())
                extracted_text = "\n\n".join(pages_text)
                if not extracted_text.strip():
                    error = "No readable text could be extracted from this PDF document."

            elif ext == "docx":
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
                    error = "No readable text could be extracted from this Word document."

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
                            default_col_idx = 0
                            for ci, c in enumerate(csv_cols):
                                if "text" in c.lower() or "content" in c.lower() or "body" in c.lower():
                                    default_col_idx = ci
                                    break
                            parts = [f"Row {ri+1}: {r[default_col_idx].strip()}" for ri, r in enumerate(csv_rows) if len(r) > default_col_idx and r[default_col_idx].strip()]
                            extracted_text = "\n\n".join(parts)
                    else:
                        extracted_text = decoded
            else:
                error = f"Unsupported file extension: .{ext}. Supported formats are .pdf, .docx, .txt, .csv, .md."

        except Exception as e:
            logger.error("Error parsing file %s: %s", fname, e)
            error = f"Failed to extract text: {str(e)}"

        final_text = extracted_text.strip() if extracted_text else ""
        item_dict = {
            "filename": fname,
            "text": final_text,
            "char_count": len(final_text),
            "is_csv": is_csv,
            "csv_cols": csv_cols
        }
        if error:
            item_dict["error"] = error
        parsed_files.append(item_dict)

    return {"files": parsed_files}