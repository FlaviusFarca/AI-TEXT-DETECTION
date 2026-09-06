import os
import unicodedata
import hashlib
import datetime
import html as html_lib
from fpdf import FPDF

def get_unicode_font_paths():
    """
    Finds available TrueType font paths for regular and bold styles.
    Supports Windows, Linux (Debian/Ubuntu DejaVu/Liberation), and macOS.
    """
    candidates = [
        # Windows
        ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"),
        ("C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/segoeuib.ttf"),
        # Linux (Debian / Ubuntu / Docker / Alpine)
        ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        ("/usr/share/fonts/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"),
        ("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
        # macOS
        ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
        ("/Library/Fonts/Arial.ttf", "/Library/Fonts/Arial Bold.ttf"),
    ]
    for reg, bold in candidates:
        if os.path.exists(reg):
            bold_path = bold if os.path.exists(bold) else reg
            return reg, bold_path
    return None, None

def clean_latin_fallback(text: str) -> str:
    """
    Fallback character cleaner only used when no TrueType Unicode font is available on host.
    """
    if not text:
        return ""
    replacements = {
        "ș": "s", "Ș": "S", "ş": "s", "Ş": "S",
        "ț": "t", "Ț": "T", "ţ": "t", "Ţ": "T",
        "ă": "a", "Ă": "A", "î": "i", "Î": "I", "â": "a", "Â": "A",
        "—": "-", "–": "-", "’": "'", "‘": "'", "‚": "'",
        "“": '"', "”": '"', "„": '"', "…": "...", "•": "*", "·": "-",
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    normalized = "".join(c for c in unicodedata.normalize('NFKD', text) if not unicodedata.combining(c))
    return normalized.encode('latin-1', 'replace').decode('latin-1')

# Backwards compatibility alias
clean_latin = clean_latin_fallback

def sanitize_text(text: str, has_unicode_font: bool) -> str:
    """
    Preserves all Unicode characters (Romanian ș, ț, ă, î, â, accents, umlauts) when TTF font is active.
    Normalizes only uncommon symbols and non-printable control characters.
    """
    if not text:
        return ""
    if not has_unicode_font:
        return clean_latin_fallback(text)
    
    # Safe typographic substitutions that maintain layout clarity
    substitutions = {
        "—": "-", "–": "-", "’": "'", "‘": "'",
        "“": '"', "”": '"', "„": '"', "…": "...",
        "\r\n": "\n", "\r": "\n",
    }
    for k, v in substitutions.items():
        text = text.replace(k, v)
    return text

def generate_pdf_report(r, original_pdf_bytes=None):
    """
    Generates cryptographically verifiable PDF forensic report with full Unicode support.
    """
    reg_font, bold_font = get_unicode_font_paths()
    has_unicode = reg_font is not None
    font_name = "TextScanFont" if has_unicode else "Helvetica"

    if original_pdf_bytes is not None:
        file_hash = hashlib.sha256(original_pdf_bytes).hexdigest()
    else:
        raw_text = "".join(seg.get("text", "") for seg in r.get("all_segments", []))
        file_hash = hashlib.sha256(raw_text.encode("utf-8")).hexdigest()
        
    fname = sanitize_text(r.get("source_filename", "Manual Text Input"), has_unicode)
    timestamp = r.get("timestamp", datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
    model_used = sanitize_text(r.get("model", "RoBERTa v2"), has_unicode)
    label_text = sanitize_text(r.get("label", ""), has_unicode)

    class PDF(FPDF):
        def header(self):
            if has_unicode:
                self.set_font(font_name, "B", 15)
            else:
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
    if has_unicode:
        pdf.add_font(font_name, fname=reg_font)
        pdf.add_font(font_name, style="B", fname=bold_font)

    pdf.add_page()
    pdf.set_font(font_name, size=11)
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

    pdf.set_font(font_name, "B", 12)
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
        seg_text = sanitize_text(seg.get("text", ""), has_unicode)
        safe_text = html_lib.escape(seg_text).replace("\n", "<br>")
        if seg.get("ai_prob", 0) >= threshold_pct:
            html_text += f'<b><font color="#dc2626">{safe_text}</font></b> '
        else:
            html_text += f"{safe_text} "

    pdf.set_font(font_name, size=10)
    try:
        pdf.write_html(html_text)
    except Exception:
        fallback_body = sanitize_text(" ".join(seg.get("text", "") for seg in r.get("all_segments", [])), has_unicode)
        pdf.multi_cell(0, 6, fallback_body)

    pdf.add_page()
    pdf.set_font(font_name, "B", 16)
    pdf.set_text_color(0, 0, 0)
    pdf.cell(0, 10, "TEXTSCAN - FORENSIC AUDIT TRAIL", new_x="LMARGIN", new_y="NEXT", align="L")
    pdf.ln(5)
    
    pdf.set_font(font_name, "", 11)
    pdf.set_text_color(50, 50, 50)
    pdf.cell(0, 8, f"Source File: {fname}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"SHA-256 Hash: {file_hash}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"Analysis Timestamp: {timestamp}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"AI Detection Model: {model_used}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(8)
    pdf.set_font(font_name, "B", 10)
    pdf.set_text_color(100, 100, 100)
    pdf.cell(0, 8, "This report is cryptographically verifiable and mathematically reproducible.", new_x="LMARGIN", new_y="NEXT")

    return bytes(pdf.output())
