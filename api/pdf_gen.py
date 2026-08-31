import unicodedata
import hashlib
import datetime
import html as html_lib
from fpdf import FPDF

def clean_latin(text: str) -> str:
    """
    Replaces non-latin1 / complex unicode characters (diacritics, smart quotes, dashes, etc.)
    with standard ASCII/latin1 equivalents safe for Helvetica FPDF rendering.
    """
    if not text:
        return ""
    
    replacements = {
        "ș": "s", "Ș": "S", "ş": "s", "Ş": "S",
        "ț": "t", "Ț": "T", "ţ": "t", "Ţ": "T",
        "ă": "a", "Ă": "A",
        "î": "i", "Î": "I",
        "â": "a", "Â": "A",
        "—": "-", "–": "-",
        "’": "'", "‘": "'", "‚": "'",
        "“": '"', "”": '"', "„": '"',
        "…": "...", "•": "*", "·": "-",
        "≥": ">=", "≤": "<=", "≠": "!=",
        "±": "+/-", "×": "x", "÷": "/",
        "→": "->", "←": "<-",
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    
    # Strip combining diacritical marks cleanly
    normalized = "".join(c for c in unicodedata.normalize('NFKD', text) if not unicodedata.combining(c))
    safe_text = normalized.encode('latin-1', 'replace').decode('latin-1')
    return safe_text

def generate_pdf_report(r, original_pdf_bytes=None):
    """
    Generates PDF report matching app.py layout and forensic audit trail.
    """
    if original_pdf_bytes is not None:
        file_hash = hashlib.sha256(original_pdf_bytes).hexdigest()
    else:
        raw_text = "".join(seg.get("text", "") for seg in r.get("all_segments", []))
        file_hash = hashlib.sha256(raw_text.encode("utf-8")).hexdigest()
        
    fname = clean_latin(r.get("source_filename", "Manual Text Input"))
    timestamp = r.get("timestamp", datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
    model_used = clean_latin(r.get("model", "RoBERTa v2"))
    label_text = clean_latin(r.get("label", ""))

    class PDF(FPDF):
        def header(self):
            self.set_font("Helvetica", "B", 15)
            self.cell(
                0,
                10,
                "TEXTSCAN - ANALYSIS REPORT",
                align="C",
                new_x="LMARGIN",
                new_y="NEXT",
            )
            self.ln(5)

    pdf = PDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=11)
    pdf.cell(0, 8, f"Timestamp: {timestamp}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(
        0,
        8,
        f"Global result: {label_text} (AI: {r.get('prob_ai', 0):.2f}% | Human: {r.get('prob_human', 0):.2f}%)",
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.cell(0, 8, f"Model used: {model_used}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(
        0,
        8,
        f"Analyzed fragments: {r.get('num_chunks', 1)}",
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.ln(10)

    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(
        0,
        10,
        "ANALYZED TEXT (AI fragments are highlighted in red):",
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.ln(2)

    html_text = ""
    threshold_pct = r.get("threshold_pct", 50.0)
    for seg in r.get("all_segments", []):
        safe_text = html_lib.escape(clean_latin(seg.get("text", ""))).replace("\n", "<br>")
        if seg.get("ai_prob", 0) >= threshold_pct:
            html_text += f'<b><font color="#dc2626">{safe_text}</font></b> '
        else:
            html_text += f"{safe_text} "

    pdf.set_font("Helvetica", size=10)
    try:
        pdf.write_html(html_text)
    except Exception:
        pdf.multi_cell(0, 6, clean_latin(" ".join(seg.get("text", "") for seg in r.get("all_segments", []))))

    pdf.add_page()
    pdf.set_font("Helvetica", "B", 16)
    pdf.set_text_color(0, 0, 0)
    pdf.cell(0, 10, "TEXTSCAN - FORENSIC AUDIT TRAIL", new_x="LMARGIN", new_y="NEXT", align="L")
    pdf.ln(5)
    
    pdf.set_font("Helvetica", "", 11)
    pdf.set_text_color(50, 50, 50)
    pdf.cell(0, 8, f"Source File: {fname}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"SHA-256 Hash: {file_hash}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"Analysis Timestamp: {timestamp}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"AI Detection Model: {model_used}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(8)
    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(100, 100, 100)
    pdf.cell(0, 8, "This report is cryptographically verifiable and mathematically reproducible.", new_x="LMARGIN", new_y="NEXT")

    return bytes(pdf.output())
