import sys
import time
import os
import re
import pandas as pd
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')

# Demo question for simultaneous test
DEMO_QUESTION = "Explain how artificial intelligence model training works in simple terms."

# Target length constraint
LENGTH_INSTRUCTION = "Your response MUST be strictly between 25 and 50 words long."

# Configured exact model names as requested by the user
PLATFORMS = {
    "Sonnet 5 (Low)": {
        "url": "https://claude.ai/new",
        "input_selectors": ['div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['.font-claude-message', '[data-is-streaming="false"]', '.grid-cols-1']
    },
    "GPT-5.5 (Instant)": {
        "url": "https://chatgpt.com/",
        "input_selectors": ['#prompt-textarea', 'div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['[data-message-author-role="assistant"]', '.markdown', '.article']
    },
    "Gemini 3.6 (Flash)": {
        "url": "https://gemini.google.com/app",
        "input_selectors": ['div[contenteditable="true"]', 'rich-textarea div', 'textarea'],
        "response_selectors": ['.response-container-content', 'message-content', '.markdown']
    },
    "DeepSeek-V3 (Instant)": {
        "url": "https://chat.deepseek.com/",
        "input_selectors": ['#chat-input', 'textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['.ds-markdown', '.chat-message', '.markdown']
    },
    "Grok 4.5 (Fast)": {
        "url": "https://grok.com/",
        "input_selectors": ['textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['.response-content', '.markdown', '.message-body']
    }
}

CSV_FILENAME = "parallel_ai_demo_dataset.csv"

def clean_extracted_text(text: str, platform_key: str) -> str:
    """Curăță prefixele nedorite, textele duplicate și formatează răspunsul curat."""
    if not text:
        return ""

    # 1. Curățare Gemini
    if "Gemini" in platform_key:
        text = re.sub(r'^Gemini said\s*', '', text, flags=re.IGNORECASE).strip()

    # 2. Curățare Claude (eliminare preambul duplicat și prefix "Claude responded:")
    if "Sonnet" in platform_key or "Claude" in platform_key:
        if "Claude responded:" in text:
            parts = text.split("Claude responded:")
            text = parts[-1].strip()

        # Eliminare fraze duplicate la început
        paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
        if len(paragraphs) > 1:
            if paragraphs[1].startswith(paragraphs[0]) or paragraphs[0] in paragraphs[1]:
                text = "\n\n".join(paragraphs[1:])
            elif len(paragraphs[0]) < len(paragraphs[1]) and paragraphs[0][:30] in paragraphs[1]:
                text = "\n\n".join(paragraphs[1:])

    # 3. Curățare marcaje markdown (bold, italic, code, headers)
    text = re.sub(r'\*\*(.*?)\*\*', r'\1', text)
    text = re.sub(r'\*(.*?)\*', r'\1', text)
    text = re.sub(r'`{1,3}(.*?)`{1,3}', r'\1', text)
    text = re.sub(r'#+\s*', '', text)

    return text.strip()

def run_parallel_ai_demo():
    print("==================================================")
    print("  PARALLEL MULTI-AI SCRAPER (SIMULTANEOUS 5 TABS)")
    print("==================================================")

    prompt_text = (
        f"Answer the following question. {LENGTH_INSTRUCTION} "
        f"IMPORTANT: Provide ONLY plain text sentences in a single paragraph. "
        f"Do NOT use markdown, bold, italic, bullet points, tables, code blocks, or diagrams:\n\n{DEMO_QUESTION}"
    )

    with sync_playwright() as p:
        print("\n[+] Conectare la Chrome (port 9222)...")
        try:
            browser = p.chromium.connect_over_cdp("http://localhost:9222")
        except Exception as e:
            print(f"[-] EROARE: Nu s-a putut conecta la Chrome pe portul 9222: {e}")
            return

        context = browser.contexts[0]
        
        # Deschidem 5 tab-uri în paralel pentru fiecare platformă
        tab_map = {}
        print("\n🚀 Deschidere 5 tab-uri SIMULTAN în browser...")
        
        for name, cfg in PLATFORMS.items():
            page = context.new_page()
            print(f"  -> Deschidere tab pentru {name}: {cfg['url']}")
            try:
                page.goto(cfg['url'], wait_until="domcontentloaded")
            except Exception as ex:
                print(f"  ⚠️ Warning navigare {name}: {ex}")
            tab_map[name] = {"page": page, "cfg": cfg}

        print("\n⏳ Așteptare 4 secunde pentru încărcare inițială tab-uri...")
        time.sleep(4)

        # Introducem promptul în toate cele 5 tab-uri în succesiune rapidă
        print("\n✍️ Trimitere prompt SIMULTAN pe toate platformele...")
        for name, data in tab_map.items():
            page = data["page"]
            cfg = data["cfg"]
            print(f"  [+] Trimitere pe {name}...")

            input_box = None
            for sel in cfg["input_selectors"]:
                try:
                    elem = page.locator(sel).first
                    if elem.is_visible():
                        input_box = elem
                        break
                except Exception:
                    continue

            if input_box:
                input_box.fill(prompt_text)
                time.sleep(0.5)
                page.keyboard.press("Enter")
            else:
                try:
                    page.keyboard.type(prompt_text)
                    page.keyboard.press("Enter")
                except Exception:
                    print(f"  ⚠️ Nu s-a putut trimite automat pe {name}")

        # Așteptăm generarea în paralel
        print("\n⏳ Generare în paralel pe toate cele 5 platforme (așteptare 12 secunde)...")
        time.sleep(12)

        # Extragem rezultatele din toate cele 5 tab-uri
        print("\n📥 Extragere rezultate din toate tab-urile...")
        all_results = []

        for name, data in tab_map.items():
            page = data["page"]
            cfg = data["cfg"]
            extracted_raw = ""

            for sel in cfg["response_selectors"]:
                try:
                    elements = page.locator(sel).all()
                    if elements:
                        extracted_raw = elements[-1].inner_text().strip()
                        if extracted_raw and len(extracted_raw) > 10:
                            break
                except Exception:
                    continue

            if not extracted_raw:
                try:
                    extracted_raw = page.locator("body").inner_text()
                except Exception:
                    extracted_raw = ""

            clean_text = clean_extracted_text(extracted_raw, name)
            word_count = len(clean_text.split())

            print(f"\n✅ {name} ({word_count} cuvinte):")
            print("--------------------------------------------------")
            print(clean_text[:250] + ("..." if len(clean_text) > 250 else ""))
            print("--------------------------------------------------")

            all_results.append({
                "question": DEMO_QUESTION,
                "answer": clean_text,
                "model": name
            })

        # Salvare în CSV cu protecție la fișiere deschise în Excel
        if all_results:
            df = pd.DataFrame(all_results)
            target_csv = CSV_FILENAME
            try:
                df.to_csv(target_csv, index=False, encoding="utf-8-sig")
            except PermissionError:
                target_csv = "parallel_ai_demo_dataset_new.csv"
                df.to_csv(target_csv, index=False, encoding="utf-8-sig")
                print(f"\n⚠️ Fișierul {CSV_FILENAME} era deschis în alt program. S-a salvat în: {target_csv}")

            print(f"\n🎉 GATA! Toate cele 5 AI-uri au fost procesate SIMULTAN.")
            print(f"[+] Dataset salvat în: {os.path.abspath(target_csv)}")
            print("[+] Coloane salvate: question | answer | model")

if __name__ == "__main__":
    run_parallel_ai_demo()
