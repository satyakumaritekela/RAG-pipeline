import os
import sys
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv
from fastembed import TextEmbedding
from qdrant_client import QdrantClient

ROOT = Path(__file__).resolve().parent.parent
COLLECTION = "documents"
MODEL = "sentence-transformers/all-MiniLM-L6-v2"  # must be the same model as in indexing.py
TOP_K = 3  # how many matches to return

# 1. Read the question from the command line
question = " ".join(sys.argv[1:]).strip()
if not question:
    raise SystemExit('Add a question: python python/retrieval.py "How do I take time off work?"')

# 2. Connect
load_dotenv(ROOT / ".env")
url = os.getenv("QDRANT_URL")
if not url:
    raise SystemExit("QDRANT_URL is missing. Copy .env.example to .env first.")
# The client assumes port 6333 when the URL has none; Qdrant Cloud also answers on 443.
parsed = urlparse(url)
client = QdrantClient(
    url=url,
    port=parsed.port or (443 if parsed.scheme == "https" else 6333),
    api_key=os.getenv("QDRANT_API_KEY") or None,
)

# 3. Embed the question into 384 numbers
model = TextEmbedding(MODEL)
question_vector = next(iter(model.embed([question]))).tolist()

# 4. Search for the closest stored vectors
points = client.query_points(
    COLLECTION, query=question_vector, limit=TOP_K, with_payload=True
).points

print(f"Question: {question}")
for point in points:
    print(f"{point.score:.3f}  {point.payload['text']}")
