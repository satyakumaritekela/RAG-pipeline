import os
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv
from qdrant_client import QdrantClient


def connect() -> QdrantClient:
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    url = os.getenv("QDRANT_URL")
    if not url:
        raise SystemExit("QDRANT_URL is missing. Copy .env.example to .env first.")
    # The client assumes port 6333 when the URL has none; Qdrant Cloud also answers on 443.
    parsed = urlparse(url)
    return QdrantClient(
        url=url,
        port=parsed.port or (443 if parsed.scheme == "https" else 6333),
        api_key=os.getenv("QDRANT_API_KEY") or None,
    )
