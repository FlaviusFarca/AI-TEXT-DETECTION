import sys
import os
import pandas as pd
from datasets import load_dataset

sys.stdout.reconfigure(encoding='utf-8')

print("==================================================")
print("  INSPECTARE CONFIGS AIGC-TEXT-BANK")
print("==================================================")

DATASET_ID = "bmbgsj/AIGC-text-bank"

print("[+] Încărcare stream 'ai_native'...")
ds_ai = load_dataset(DATASET_ID, "ai_native", streaming=True, split="train")

stream_ai = iter(ds_ai)
first_ai = next(stream_ai)
print("\n[+] Structură AI Native:")
print("Coloane:", list(first_ai.keys()))
print("Exemplu:", first_ai)

print("\n[+] Încărcare stream 'human'...")
ds_human = load_dataset(DATASET_ID, "human", streaming=True, split="train")
stream_human = iter(ds_human)
first_human = next(stream_human)
print("\n[+] Structură Human:")
print("Coloane:", list(first_human.keys()))
print("Exemplu:", first_human)

# Căutăm ce modele unice există în primele 500 de mostre din ai_native
print("\n[+] Căutare modele în 'ai_native'...")
models_found = set()
models_found.add(first_ai.get('model', first_ai.get('generator', 'unknown')))

for idx in range(300):
    item = next(stream_ai)
    m = item.get('model', item.get('generator', 'unknown'))
    models_found.add(m)

print(f"Modele detectate în eșantion: {models_found}")
