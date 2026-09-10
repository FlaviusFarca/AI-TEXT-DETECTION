import sys
import time
import os
import re
import json
import signal
import pandas as pd
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')

# DISCLAIMER: This script was created strictly for academic research and experimental dataset
# benchmarking for the Bachelor's thesis (Licență Farca Flavius).
# Use solely in accordance with respective AI platform Terms of Service.

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Fișiere de stare și salvare
STATE_FILENAME = os.path.join(BASE_DIR, "progress_state.json")
DATASET_CSV = os.path.join(BASE_DIR, "dataset_generated.csv")
INPUT_QUESTIONS_CSV = os.path.join(BASE_DIR, "hc3_dataset.csv")

# 5 Intervale de lungime rotite ciclic
LENGTH_BUCKETS = [
    {"name": "10-25 cuvinte", "instruction": "Your response MUST be strictly between 10 and 25 words long."},
    {"name": "25-40 cuvinte", "instruction": "Your response MUST be strictly between 25 and 40 words long."},
    {"name": "40-55 cuvinte", "instruction": "Your response MUST be strictly between 40 and 55 words long."},
    {"name": "55-70 cuvinte", "instruction": "Your response MUST be strictly between 55 and 70 words long."},
    {"name": "70-95 cuvinte", "instruction": "Your response MUST be strictly between 70 and 95 words long."}
]

# Configurație platforme AI
PLATFORMS = {
    "Sonnet 5 (Low)": {
        "url": "https://claude.ai/new",
        "input_selectors": ['div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['.font-claude-message p', '.font-claude-message', '[data-is-streaming="false"]'],
        "rate_limit_keywords": ["you have no messages remaining", "rate limit", "try again later"]
    },
    "GPT-5.5 (Instant)": {
        "url": "https://chatgpt.com/",
        "input_selectors": ['#prompt-textarea', 'div[contenteditable="true"]', 'textarea'],
        "response_selectors": ['div[data-message-author-role="assistant"] div.markdown', 'div[data-message-author-role="assistant"]'],
        "rate_limit_keywords": ["you've reached your limit", "too many requests", "rate limit"]
    },
    "Gemini 3.6 (Flash)": {
        "url": "https://gemini.google.com/app",
        "input_selectors": ['div[contenteditable="true"]', 'rich-textarea div', 'textarea'],
        "response_selectors": ['message-content .markdown', '.response-container-content'],
        "rate_limit_keywords": ["quota exceeded", "rate limit", "please wait"]
    },
    "DeepSeek-V3 (Instant)": {
        "url": "https://chat.deepseek.com/",
        "input_selectors": ['#chat-input', 'textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['.ds-markdown', '.chat-message'],
        "rate_limit_keywords": ["server busy", "rate limit", "too many requests"]
    },
    "Grok 4.5 (Fast)": {
        "url": "https://grok.com/",
        "input_selectors": ['textarea', 'div[contenteditable="true"]'],
        "response_selectors": ['div[class*="response"]', '.prose', 'div.markdown'],
        "rate_limit_keywords": ["rate limit", "limit reached", "try again"]
    }
}

# Variabile globale
global_state = {}
global_scraped_data = []
stop_requested = False

def load_progress_state():
    """Încarcă starea salvată per model sau inițializează stare nouă."""
    if os.path.exists(STATE_FILENAME):
        try:
            with open(STATE_FILENAME, "r", encoding="utf-8") as f:
                state = json.load(f)
                print(f"[+] S-a încărcat starea anterioară din '{STATE_FILENAME}':")
                for m, info in state.items():
                    print(f"    - {m}: Următoarea întrebare -> #{info.get('next_q_index', 0)+1} | Status: {info.get('status', 'active')}")
                return state
        except Exception as e:
            print(f"⚠️ Warning citire stare: {e}")

    state = {}
    for name in PLATFORMS.keys():
        state[name] = {"next_q_index": 0, "status": "active"}
    return state

def save_progress_state(state, scraped_data):
    """Salvează starea și fișierul CSV în mod sigur."""
    try:
        with open(STATE_FILENAME, "w", encoding="utf-8") as f:
            json.dump(state, f, indent=2, ensure_ascii=False)

        if scraped_data:
            df = pd.DataFrame(scraped_data)
            if os.path.exists(DATASET_CSV):
                df.to_csv(DATASET_CSV, mode='a', header=False, index=False, encoding="utf-8-sig")
            else:
                df.to_csv(DATASET_CSV, mode='w', header=True, index=False, encoding="utf-8-sig")
            scraped_data.clear()

        print(f"💾 [SALVARE SIGURĂ] Starea și datele au fost salvate în '{STATE_FILENAME}' și '{DATASET_CSV}'!")
    except Exception as e:
        print(f"❌ Eroare la salvarea stării: {e}")

def signal_handler(sig, frame):
    """Oprește rularea în mod sigur la Ctrl+C / Stop."""
    global stop_requested
    print("\n\n🛑 [OPRIRE SIGURĂ DETECTATĂ] Se salvează progresul curent și se închide curat...")
    stop_requested = True

signal.signal(signal.SIGINT, signal_handler)
signal.signal(signal.SIGTERM, signal_handler)

def clean_extracted_text(text: str, platform_key: str) -> str:
    """Curăță artefactele UI și formatează textul."""
    if not text:
        return ""

    ui_noise_patterns = [
        r"Skip to content", r"Chat history", r"ChatGPT", r"New chat", r"Images", r"Library", 
        r"Plugins", r"Projects", r"Codex", r"More", r"Recents", r"Upgrade", r"Free",
        r"ChatGPT can make mistakes.*", r"Toggle Sidebar", r"Search", r"Ctrl\+K", r"Ctrl\+J",
        r"Imagine", r"Automations", r"Skills and Connectors", r"Add project", r"History", r"Today", r"Earlier"
    ]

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

    if "Gemini" in platform_key:
        text = re.sub(r'^Gemini said\s*', '', text, flags=re.IGNORECASE).strip()
        text = re.sub(r'You can learn more about.*', '', text, flags=re.DOTALL | re.IGNORECASE).strip()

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

    text = re.sub(r'\*\*(.*?)\*\*', r'\1', text)
    text = re.sub(r'\*(.*?)\*', r'\1', text)
    text = re.sub(r'`{1,3}(.*?)`{1,3}', r'\1', text)
    text = re.sub(r'#+\s*', '', text)

    return text.strip()

def run_parallel_ai_generator(max_questions=100):
    global global_state, global_scraped_data, stop_requested

    print("==================================================")
    print("  PARALLEL MULTI-AI DATASET GENERATOR (RESILIENȚĂ TOTALĂ)")
    print("==================================================")

    if not os.path.exists(INPUT_QUESTIONS_CSV):
        print(f"[-] EROARE: Fișierul de întrebări '{INPUT_QUESTIONS_CSV}' nu există!")
        return

    df_questions = pd.read_csv(INPUT_QUESTIONS_CSV)
    questions_list = df_questions['question'].drop_duplicates().tolist()
    total_q = min(len(questions_list), max_questions)

    print(f"[+] Total întrebări disponibile: {total_q}")
    global_state = load_progress_state()

    with sync_playwright() as p:
        print("\n[+] Conectare la Chrome (127.0.0.1:9222)...")
        try:
            browser = p.chromium.connect_over_cdp("http://127.0.0.1:9222")
        except Exception as e:
            print(f"[-] EROARE: Nu s-a putut conecta la Chrome pe portul 9222: {e}")
            return

        context = browser.contexts[0]

        # Creăm 5 tab-uri persistente o singură dată la început
        print("🚀 Deschidere 5 tab-uri persistente în Chrome...")
        persistent_pages = {}
        for name in PLATFORMS.keys():
            persistent_pages[name] = context.new_page()

        max_completed = min(info["next_q_index"] for info in global_state.values())

        for q_idx in range(max_completed, total_q):
            if stop_requested:
                break

            question = questions_list[q_idx]
            length_cfg = LENGTH_BUCKETS[q_idx % len(LENGTH_BUCKETS)]

            active_models_for_q = [
                m for m, info in global_state.items() 
                if info["status"] == "active" and info["next_q_index"] <= q_idx
            ]

            if not active_models_for_q:
                if not any(info["status"] == "active" for info in global_state.values()):
                    print("⚠️ Toate modelele sunt în timeout. Generarea se oprește în siguranță.")
                    break
                continue

            print(f"\n==================================================")
            print(f" ❓ ÎNTREBAREA #{q_idx+1}/{total_q}: '{question[:70]}...'")
            print(f" 📏 CERINȚĂ LUNGIME: {length_cfg['name']}")
            print(f" 🤖 MODELE ACTIVE ({len(active_models_for_q)}): {', '.join(active_models_for_q)}")
            print(f"==================================================")

            # Navigăm tab-urile persistente la URL-urile lor pentru a reseta conversația
            tab_map = {}
            for name in active_models_for_q:
                cfg = PLATFORMS[name]
                page = persistent_pages[name]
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

            print("✍️ Trimitere prompt SIMULTAN...")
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

            print("⏳ Generare în paralel (așteptare 12 secunde)...")
            time.sleep(12)

            print("📥 Extragere rezultate și verificare rate limit...")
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

                is_rate_limited = any(keyword.lower() in extracted_raw.lower() for keyword in cfg["rate_limit_keywords"])
                
                if is_rate_limited:
                    print(f"  🛑 [TIMEOUT/RATE LIMIT] Modelul '{name}' a atins limita la întrebarea #{q_idx+1}!")
                    global_state[name]["status"] = "rate_limited"
                else:
                    clean_text = clean_extracted_text(extracted_raw, name)
                    word_count = len(clean_text.split())

                    if word_count > 3:
                        print(f"  ✅ {name} ({word_count} cuvinte) - Salvat!")
                        global_scraped_data.append({
                            "question": question,
                            "answer": clean_text,
                            "model": name,
                            "target_bucket": length_cfg['name'],
                            "word_count": word_count,
                            "question_idx": q_idx + 1
                        })
                        global_state[name]["next_q_index"] = q_idx + 1

            save_progress_state(global_state, global_scraped_data)

    print("\n==================================================")
    print("  🏁 SESIUNE FINALIZATĂ SAU ÎNTRERUPTĂ")
    print("==================================================")
    save_progress_state(global_state, global_scraped_data)

if __name__ == "__main__":
    run_parallel_ai_generator(max_questions=100)
