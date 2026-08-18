import sys
import time
import os
import re
import pandas as pd
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')

# 5 Întrebări reale extrase din HC3 Dataset
HC3_QUESTIONS = [
    "Why is every book I hear about a 'NY Times #1 Best Seller'? Shouldn't there only be one '#1' best seller?",
    "If salt is so bad for cars, why do we use it on the roads? Is there no other option?",
    "Why do we still have SD TV channels when HD looks like SD on an old TV? Couldn't we just have the HD version and delete the SD ones?",
    "Why has nobody assassinated Kim Jong-un? He is such a pest to basically the entire world.",
    "How was airplane technology able to advance so quickly after the Wright Brothers' first flight?"
]

# 5 Cele 5 intervale de lungime cerute de utilizator
LENGTH_BUCKETS = [
    {"name": "10-25 cuvinte", "instruction": "Your response MUST be strictly between 10 and 25 words long."},
    {"name": "25-40 cuvinte", "instruction": "Your response MUST be strictly between 25 and 40 words long."},
    {"name": "40-55 cuvinte", "instruction": "Your response MUST be strictly between 40 and 55 words long."},
    {"name": "55-70 cuvinte", "instruction": "Your response MUST be strictly between 55 and 70 words long."},
    {"name": "70-95 cuvinte", "instruction": "Your response MUST be strictly between 70 and 95 words long."}
]

# Selectori ultra-specifici pentru fiecare platformă
PLATFORMS = {
    "Sonnet 5 (Low)": {
        "url": "https://claude.ai/new",
        "input_selectors": ['div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['.font-claude-message p', '.font-claude-message', '[data-is-streaming="false"]']
    },
    "GPT-5.5 (Instant)": {
        "url": "https://chatgpt.com/",
        "input_selectors": ['#prompt-textarea', 'div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['div[data-message-author-role="assistant"] div.markdown', 'div[data-message-author-role="assistant"]', '.markdown']
    },
    "Gemini 3.6 (Flash)": {
        "url": "https://gemini.google.com/app",
        "input_selectors": ['div[contenteditable="true"]', 'rich-textarea div', 'textarea'],
        "response_selectors": ['message-content .markdown', '.response-container-content', '.markdown']
    },
    "DeepSeek-V3 (Instant)": {
        "url": "https://chat.deepseek.com/",
        "input_selectors": ['#chat-input', 'textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['.ds-markdown', '.chat-message']
    },
    "Grok 4.5 (Fast)": {
        "url": "https://grok.com/",
        "input_selectors": ['textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['div[class*="response"]', '.prose', 'div.markdown']
    }
}

CSV_FILENAME = "hc3_scraped_parallel_demo.csv"

def clean_extracted_text(text: str, platform_key: str) -> str:
    """Curăță 100% toate artefactele UI, istoricul, linkurile adiacente și prefixele pe toate cele 5 platforme."""
    if not text:
        return ""

    # Meniu UI general / Artefacte de eliminat
    ui_noise_patterns = [
        r"Skip to content", r"Chat history", r"ChatGPT", r"New chat", r"Images", r"Library", 
        r"Plugins", r"Projects", r"Codex", r"More", r"Recents", r"Upgrade", r"Free",
        r"ChatGPT can make mistakes.*", r"Toggle Sidebar", r"Search", r"Ctrl\+K", r"Ctrl\+J",
        r"Imagine", r"Automations", r"Skills and Connectors", r"Add project", r"History", r"Today", r"Earlier"
    ]

    # 1. Curățare artefacte UI
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    cleaned_lines = []
    
    for line in lines:
        if any(re.search(pat, line, re.IGNORECASE) for pat in ui_noise_patterns):
            continue
        if "Answer the following question. Your response MUST be strictly" in line:
            continue
        if "IMPORTANT: Provide ONLY plain text sentences" in line:
            continue
        cleaned_lines.append(line)

    text = "\n\n".join(cleaned_lines).strip()

    # 2. Curățare Gemini
    if "Gemini" in platform_key:
        text = re.sub(r'^Gemini said\s*', '', text, flags=re.IGNORECASE).strip()
        text = re.sub(r'You can learn more about.*', '', text, flags=re.DOTALL | re.IGNORECASE).strip()

    # 3. Curățare Claude
    if "Sonnet" in platform_key or "Claude" in platform_key:
        if "Claude responded:" in text:
            parts = text.split("Claude responded:")
            text = parts[-1].strip()

        paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
        if len(paragraphs) > 1:
            if paragraphs[1].startswith(paragraphs[0]) or paragraphs[0] in paragraphs[1]:
                text = "\n\n".join(paragraphs[1:])
            elif len(paragraphs[0]) < len(paragraphs[1]) and paragraphs[0][:30] in paragraphs[1]:
                text = "\n\n".join(paragraphs[1:])

    # 4. Curățare generală markdown
    text = re.sub(r'\*\*(.*?)\*\*', r'\1', text)
    text = re.sub(r'\*(.*?)\*', r'\1', text)
    text = re.sub(r'`{1,3}(.*?)`{1,3}', r'\1', text)
    text = re.sub(r'#+\s*', '', text)

    return text.strip()

def run_hc3_parallel_demo():
    print("==================================================")
    print("  PARALLEL MULTI-AI SCRAPER (RESET CHAT PER Q)")
    print("==================================================")

    all_results = []

    with sync_playwright() as p:
        print("\n[+] Conectare la Chrome (port 9222)...")
        try:
            browser = p.chromium.connect_over_cdp("http://localhost:9222")
        except Exception as e:
            print(f"[-] EROARE: Nu s-a putut conecta la Chrome pe portul 9222: {e}")
            return

        context = browser.contexts[0]

        # Parcurgem cele 5 întrebări HC3
        for q_idx, question in enumerate(HC3_QUESTIONS):
            length_cfg = LENGTH_BUCKETS[q_idx]
            print(f"\n==================================================")
            print(f" ❓ ÎNTREBAREA {q_idx+1}/5 (HC3): '{question}'")
            print(f" 📏 CERINȚĂ LUNGIME: {length_cfg['name']}")
            print(f"==================================================")

            # Deschidem / resetăm cele 5 tab-uri curat la fiecare întrebare
            tab_map = {}
            for name, cfg in PLATFORMS.items():
                page = context.new_page()
                try:
                    page.goto(cfg['url'], wait_until="domcontentloaded")
                except Exception:
                    pass
                tab_map[name] = {"page": page, "cfg": cfg}

            time.sleep(3)

            prompt_text = (
                f"Answer the following question. {length_cfg['instruction']} "
                f"IMPORTANT: Provide ONLY plain text sentences in a single paragraph. "
                f"Do NOT use markdown, bold, italic, bullet points, tables, code blocks, or diagrams:\n\n{question}"
            )

            # Introducem promptul în toate cele 5 tab-uri în succesiune rapidă
            print("✍️ Trimitere prompt SIMULTAN pe toate cele 5 platforme...")
            for name, data in tab_map.items():
                page = data["page"]
                cfg = data["cfg"]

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
                    time.sleep(0.4)
                    page.keyboard.press("Enter")
                else:
                    try:
                        page.keyboard.type(prompt_text)
                        page.keyboard.press("Enter")
                    except Exception:
                        print(f"  ⚠️ Nu s-a putut trimite pe {name}")

            # Așteptăm generarea în paralel pentru această întrebare
            print("⏳ Generare în paralel (așteptare 12 secunde)...")
            time.sleep(12)

            # Extragem rezultatele din toate cele 5 tab-uri
            print("📥 Extragere rezultate...")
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

                print(f"  ✅ {name} ({word_count} cuvinte) - Bucket {length_cfg['name']}")

                all_results.append({
                    "question": question,
                    "answer": clean_text,
                    "model": name,
                    "target_bucket": length_cfg['name'],
                    "word_count": word_count
                })

            # Închidem tab-urile acestei runde pentru a menține memoria curată
            for name, data in tab_map.items():
                try:
                    data["page"].close()
                except Exception:
                    pass

            # Salvare în CSV
            df_temp = pd.DataFrame(all_results)
            try:
                df_temp.to_csv(CSV_FILENAME, index=False, encoding="utf-8-sig")
            except PermissionError:
                df_temp.to_csv("hc3_scraped_parallel_demo_clean.csv", index=False, encoding="utf-8-sig")

        print(f"\n🎉 GATA! Toate cele 5 întrebări HC3 au fost procesate pe cele 5 AI-uri.")
        print(f"[+] Total perechi Q&A extrase: {len(all_results)}")
        print(f"[+] Dataset salvat în: {os.path.abspath(CSV_FILENAME)}")

if __name__ == "__main__":
    run_hc3_parallel_demo()
