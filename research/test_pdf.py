import hashlib
import fitz # PyMuPDF
import datetime

# Dummy data
fpdf_raw = open("test.pdf", "rb").read() if False else b"%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n/Pages 2 0 R\n>>\nendobj\n2 0 obj\n<<\n/Type /Pages\n/Count 1\n/Kids [3 0 R]\n>>\nendobj\n3 0 obj\n<<\n/Type /Page\n/Parent 2 0 R\n/MediaBox [0 0 595 842]\n>>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer\n<<\n/Size 4\n/Root 1 0 R\n>>\nstartxref\n193\n%%EOF\n"

br = {
    "source_filename": "test.pdf [V1]",
    "label": "50% AI",
    "prob_ai": 50,
    "prob_human": 50,
    "ai_percentage": 50,
    "model": "RoBERTa v1",
    "model_key": "v1",
    "num_chunks": 1,
    "high_ai_segments": [],
    "all_segments": [],
    "timestamp": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
}

def generate_pdf_report(r, original_pdf_bytes=None):
    if original_pdf_bytes is not None:
        file_hash = hashlib.sha256(original_pdf_bytes).hexdigest()
    else:
        file_hash = "dummy"

    fname = r.get("source_filename", "Manual Text Input")
    timestamp = r.get("timestamp", "")
    model_used = r.get("model", "")

    if original_pdf_bytes is not None:
        doc = fitz.open(stream=original_pdf_bytes, filetype="pdf")
        # Add Audit Page
        audit_page = doc.new_page(-1, width=595, height=842) # A4
        audit_page.insert_text((50, 50), "TEXTSCAN - FORENSIC AUDIT TRAIL", fontsize=16, fontname="helv-bo", color=(0,0,0))
        return doc.tobytes()
    return b""

try:
    br["pdf_report_bytes"] = generate_pdf_report(br, fpdf_raw)
    print("Success, bytes len:", len(br["pdf_report_bytes"]))
except Exception as e:
    print("Error:", e)

is_pdf_or_docx = ".pdf" in br["source_filename"].lower() or ".docx" in br["source_filename"].lower()
print("Is PDF:", is_pdf_or_docx)
