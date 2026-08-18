import sys
import time
import os
import re
import pandas as pd
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')

# Demo questions
DEMO_QUESTIONS = [
    "Explain how artificial intelligence model training works in simple terms.",
    "What are the main differences between classical computing and quantum computing?",
    "How does photosynthesis convert sunlight into energy for plants?"
]

# Length constraints buckets to ensure uniform distribution
LENGTH_BUCKETS = [
    {"name": "Ultra-Short (10-25 words)", "instruction": "Your response MUST be strictly between 10 and 25 words long."},
    {"name": "Short (25-45 words)", "instruction": "Your response MUST be strictly between 25 and 45 words long."},
    {"name": "Medium (45-65 words)", "instruction": "Your response MUST be strictly between 45 and 65 words long."},
    {"name": "Long (65-85 words)", "instruction": "Your response MUST be strictly between 65 and 85 words long."}
]

# Supported platform configurations with exact model names
PLATFORMS = {
    "Claude (Sonnet 3.5)": {
        "url": "https://claude.ai/new",
        "domain": "claude.ai",
        "input_selectors": ['div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['.font-claude-message', '[data-is-streaming="false"]', '.grid-cols-1']
    },
    "ChatGPT (GPT-4o)": {
        "url": "https://chatgpt.com/",
        "domain": "chatgpt.com",
        "input_selectors": ['#prompt-textarea', 'div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['[data-message-author-role="assistant"]', '.markdown', '.article']
    },
    "Gemini (1.5 Flash)": {
        "url": "https://gemini.google.com/app",
        "domain": "gemini.google.com",
        "input_selectors": ['div[contenteditable="true"]', 'rich-textarea div', 'textarea'],
        "response_selectors": ['.response-container-content', 'message-content', '.markdown']
    },
    "DeepSeek (V3)": {
        "url": "https://chat.deepseek.com/",
        "domain": "deepseek.com",
        "input_selectors": ['#chat-input', 'textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['.ds-markdown', '.chat-message', '.markdown']
    },
    "Grok (2)": {
        "url": "https://grok.com/",
        "domain": "grok.com",
        "input_selectors": ['textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['.response-content', '.markdown', '.message-body']
    }
}

CSV_FILENAME = "multi_ai_demo_dataset.csv"

def clean_extracted_text(text: str, platform_key: str) -> str:
    """Curăță prefixele nedorite precum 'Claude responded:' sau 'Gemini said' și formatează textul."""
    if not text:
        return ""

    # 1. Curățare Gemini ("Gemini said" sau "Gemini said\n\n")
    if "Gemini" in platform_key:
        text = re.sub(r'^Gemini said\s*', '', text, flags=re.IGNORECASE).strip()

    # 2. Curățare Claude ("Claude responded: ...")
    if "Claude" in platform_key:
        if "Claude responded:" in text:
            # Eliminăm bucata de la început până la noul paragraf
            parts = text.split("Claude responded:")
            if len(parts) > 1:
                # Dacă s-a extras de două ori (preambul + răspuns), luăm ultima parte curată
                sub_text = parts[-1].strip()
                # Dacă sub_text începe cu un fragment scurt urmat de \n\n, luăm corpul principal
                lines = [line.strip() for line in sub_text.split("\n") if line.strip()]
                if len(lines) > 1 and len(lines[0]) < 120 and lines[0] in lines[1]:
                    text = "\n".join(lines[1:])
                else:
                    text = sub_text

    # 3. Curățare marcaje markdown (bold, italic, header-e, backticks)
    text = re.sub(r'\*\*(.*?)\*\*', r'\1', text)  # Elimină bold **text**
    text = re.sub(r'\*(.*?)\*', r'\1', text)      # Elimină italic *text*
    text = re.sub(r'`{1,3}(.*?)`{1,3}', r'\1', text)  # Elimină cod `text`
    text = re.sub(r'#+\s*', '', text)             # Elimină titluri #

    # Curățare spații și linii multiple de la început/sfârșit
    text = text.strip()
    return text

def send_prompt_and_get_response(page, platform_name, platform_cfg, question, length_cfg):
    print(f"\n[{platform_name}] ❓ Întrebare: '{question}'")
    print(f"[{platform_name}] 📏 Lungime țintă: {length_cfg['name']}")

    # Prompt strict care cere DOAR text simplu în paragraf (fără schemă, bold, italic)
    prompt_text = (
        f"Answer the following question. {length_cfg['instruction']} "
        f"IMPORTANT: Provide ONLY plain text sentences in a single paragraph. "
        f"Do NOT use markdown, bold, italic, bullet points, tables, code blocks, or diagrams:\n\n{question}"
    )

    # Găsire casetă de introducere text
    input_box = None
    for sel in platform_cfg["input_selectors"]:
        try:
            elem = page.locator(sel).first
            if elem.is_visible():
                input_box = elem
                break
        except Exception:
            continue

    if not input_box:
        print(f"[{platform_name}] ⚠️ Casetă text negăsită automat. Se încearcă scriere directă...")
        time.sleep(3)
        page.keyboard.type(prompt_text)
    else:
        input_box.fill(prompt_text)
        time.sleep(1)

    print(f"[{platform_name}] 🚀 Se trimite promptul...")
    page.keyboard.press("Enter")

    print(f"[{platform_name}] ⏳ Se așteaptă generarea...")
    time.sleep(12)  # Așteptare generare/streaming

    # Extragere răspuns
    extracted_raw = ""
    for sel in platform_cfg["response_selectors"]:
        try:
            elements = page.locator(sel).all()
            if elements:
                extracted_raw = elements[-1].inner_text().strip()
                if extracted_raw and len(extracted_raw) > 10:
                    break
        except Exception:
            continue

    if not extracted_raw:
        extracted_raw = page.locator("body").inner_text()

    # Curățare text răspuns conform cerințelor 1 & 3
    final_answer = clean_extracted_text(extracted_raw, platform_name)

    word_count = len(final_answer.split())
    print(f"[{platform_name}] ✅ Răspuns curățat extrase ({word_count} cuvinte):")
    print("--------------------------------------------------")
    print(final_answer[:300] + ("..." if len(final_answer) > 300 else ""))
    print("--------------------------------------------------")

    return {
        "question": question,
        "answer": final_answer,
        "model": platform_name
    }

def run_multi_ai_demo():
    print("==================================================")
    print("   MULTI-AI PLATFORM WEB SCRAPER (CU FIX-URI)")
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
        pages = context.pages
        page = pages[0] if len(pages) > 0 else context.new_page()

        for platform_name, platform_cfg in PLATFORMS.items():
            print(f"\n==================================================")
            print(f" 🌐 PLATFORMĂ: {platform_name}")
            print(f"==================================================")

            print(f"[+] Navigare la {platform_cfg['url']}...")
            try:
                page.goto(platform_cfg['url'])
                time.sleep(4)
            except Exception as e:
                print(f"[-] Nu s-a putut naviga la {platform_cfg['url']}: {e}")
                continue

            for q_idx, question in enumerate(DEMO_QUESTIONS):
                length_cfg = LENGTH_BUCKETS[q_idx % len(LENGTH_BUCKETS)]
                try:
                    res = send_prompt_and_get_response(page, platform_name, platform_cfg, question, length_cfg)
                    all_results.append(res)
                    time.sleep(3)
                except Exception as ex:
                    print(f"[-] Eroare la întrebarea {q_idx+1} pe {platform_name}: {ex}")

        if all_results:
            df = pd.DataFrame(all_results)
            df.to_csv(CSV_FILENAME, index=False, encoding="utf-8-sig")
            print(f"\n[+] GATA! S-au extras {len(all_results)} răspunsuri pe {len(PLATFORMS)} platforme.")
            print(f"[+] Dataset salvat în: {os.path.abspath(CSV_FILENAME)}")
            print("[+] Coloane salvate: question | answer | model")

if __name__ == "__main__":
    run_multi_ai_demo()
