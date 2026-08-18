import os
from typing import Optional
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

DEFAULT_MODEL = "deepseek/deepseek-v4-pro-free"
BASE_URL = "https://api.orcarouter.ai/v1"

def get_orcarouter_client(api_key: Optional[str] = None) -> OpenAI:
    key = api_key or os.environ.get("ORCAROUTER_API_KEY", "")
    if not key:
        raise ValueError("ORCAROUTER_API_KEY environment variable or api_key parameter is required.")
    return OpenAI(
        base_url=BASE_URL,
        api_key=key,
    )

def generate_deepseek_text(prompt: str, api_key: Optional[str] = None, system_prompt: Optional[str] = None, model: str = DEFAULT_MODEL) -> str:
    client = get_orcarouter_client(api_key)
    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    response = client.chat.completions.create(
        model=model,
        messages=messages,
    )
    return response.choices[0].message.content

if __name__ == "__main__":
    import sys
    test_prompt = sys.argv[1] if len(sys.argv) > 1 else "Hello from Antigravity!"
    try:
        res = generate_deepseek_text(test_prompt)
        print("Response from DeepSeek V4 Pro:")
        print(res)
    except Exception as e:
        print(f"Error: {e}")
