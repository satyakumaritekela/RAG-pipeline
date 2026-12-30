"""One call to the LLM.

Google offers its models in OpenAI's format too, and many other providers use the same format, so changing the
provider means changing the address, the model and the key.
"""

import json
import os
from pathlib import Path
from urllib.request import Request, urlopen

from dotenv import load_dotenv

URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
MODEL = "gemini-3.5-flash-lite"  # small and fast: the facts come from our texts, not from the model
TRIES = 2

load_dotenv(Path(__file__).resolve().parents[2] / ".env")


def ask_gemini(instructions: str, message: str, timeout: float = 20) -> str:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise SystemExit("GEMINI_API_KEY is missing. Add it to .env first.")
    body = {
        "model": MODEL,
        "reasoning_effort": "low",
        "messages": [
            {"role": "system", "content": instructions},  # our rules
            {"role": "user", "content": message},  # the question and the texts
        ],
    }
    request = Request(
        URL,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
    )
    for attempt in range(1, TRIES + 1):
        try:
            # A time limit: better to fail than to leave someone waiting
            with urlopen(request, timeout=timeout) as response:
                text = json.load(response)["choices"][0]["message"].get("content") or ""
            if not text.strip():
                raise ValueError("Gemini returned no text.")
            return text.strip()
        except (OSError, ValueError) as error:  # OSError covers refused requests and timeouts
            # 429: too many requests this minute. Trying again now would only use up more of them.
            if attempt == TRIES or getattr(error, "code", None) == 429:
                raise
