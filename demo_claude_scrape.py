import sys
import time
import os
import pandas as pd
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')

DEMO_QUESTION = "Explain how artificial intelligence model training works in simple terms."

# Poti specifica versiunea exacta a modelului aici (ex: "Claude 3.5 Sonnet", "Claude 3 Opus", "Claude 3.7 Sonnet")
DEFAULT_MODEL_NAME = "Claude 3.5 Sonnet"
CSV_FILENAME = "demo_claude_dataset.csv"

def get_active_model_name(page):
    """Încearcă să extragă versiunea exactă a modelului din interfața Claude."""
    try:
        # Căutăm butonul selector de model de pe site-ul Claude (ex: Sonnet 3.5, Opus etc.)
        model_selector = page.locator('button[data-testid="model-selector-dropdown"], [aria-label*="Model"], button:has-text("Sonnet"), button:has-text("Opus"), button:has-text("Haiku")').first
        if model_selector.is_visible():
            text = model_selector.inner_text().strip().replace("\n", " ")
            if text:
                return f"Claude ({text})"
    except Exception:
        pass
    return DEFAULT_MODEL_NAME

def run_demo():
    print("==================================================")
    print("  CLAUDE WEB SCRAPE DEMO - DETECTARE MODEL")
    print("==================================================")

    with sync_playwright() as p:
        print("\n[+] Conectare la Chrome (port 9222)...")
        try:
            browser = p.chromium.connect_over_cdp("http://localhost:9222")
        except Exception as e:
            print("[-] EROARE: Nu s-a putut conecta la Chrome. Asigura-te ca ai deschis Chrome cu --remote-debugging-port=9222!")
            print(f"Detalii eroare: {e}")
            return

        context = browser.contexts[0]
        pages = context.pages
        page = pages[0] if len(pages) > 0 else context.new_page()

        print("[+] Verificare pagina Claude.ai...")
        if "claude.ai" not in page.url:
            page.goto("https://claude.ai/new")
            time.sleep(3)

        # Extragem versiunea exactă a modelului din UI
        detected_model = get_active_model_name(page)
        print(f"[+] Model detectat / specificat: '{detected_model}'")

        print(f"\n[?] Intrebare Demo: '{DEMO_QUESTION}'")
        
        # Prompt specific cu cerinta intre 10 si 80 de cuvinte
        prompt_text = (
            f"Answer the following question. Your response MUST be between 10 and 80 words long. "
            f"Be clear and concise:\n\n{DEMO_QUESTION}"
        )

        print("[+] Se introduce promptul in Claude...")
        
        # Cautam selectorul pentru caseta de text a lui Claude
        input_box = page.locator('div[contenteditable="true"]').first
        if not input_box.is_visible():
            input_box = page.locator('textarea').first

        input_box.fill(prompt_text)
        time.sleep(1)

        print("[+] Se trimite intrebarea...")
        page.keyboard.press("Enter")

        print("[+] Se asteapta raspunsul generat de Claude...")
        time.sleep(10) # Timp de generare si streaming

        # Extragere raspuns
        response_elements = page.locator('.font-claude-message, [data-is-streaming="false"], .grid-cols-1').all()
        
        extracted_answer = ""
        if response_elements:
            # Preluam ultimul mesaj creat de asistent
            extracted_answer = response_elements[-1].inner_text().strip()
        else:
            # Fallback direct din body daca selectorul este diferit
            all_text = page.locator("body").inner_text()
            extracted_answer = "Raspuns generat pe ecran (verificati manual daca selectorul s-a schimbat)."

        word_count = len(extracted_answer.split())
        print("\n[+] RASPUNS EXTRAS CU SUCCES:")
        print("--------------------------------------------------")
        print(extracted_answer)
        print("--------------------------------------------------")
        print(f"[*] Numar cuvinte: {word_count}")

        # Structura ceruta: question, answer, model
        data = [{
            "question": DEMO_QUESTION,
            "answer": extracted_answer,
            "model": detected_model
        }]

        df = pd.DataFrame(data)
        df.to_csv(CSV_FILENAME, index=False, encoding="utf-8-sig")
        print(f"\n[+] Fisierul CSV a fost salvat ca: {os.path.abspath(CSV_FILENAME)}")
        print(f"[+] Model salvat in CSV: '{detected_model}'")
        print("[+] Coloane salvate: question | answer | model")

if __name__ == "__main__":
    run_demo()
