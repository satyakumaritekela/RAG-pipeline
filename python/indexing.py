import json
import os
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv
from fastembed import TextEmbedding
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams

ROOT = Path(__file__).resolve().parent.parent
COLLECTION = "documents"
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
VECTOR_SIZE = 384  # numbers per vector, fixed by the model

# 1. Connect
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

# 2. Create the collection, only if it is not there yet
if not client.collection_exists(COLLECTION):
    client.create_collection(
        COLLECTION,
        vectors_config=VectorParams(size=VECTOR_SIZE, distance=Distance.COSINE),
    )

# 3. Load the documents (each one is short, so no chunking yet)
documents = json.loads((ROOT / "data" / "sample-documents.json").read_text("utf-8"))

# 4. Embed: turn each text into 384 numbers
model = TextEmbedding(MODEL)
vectors = list(model.embed([doc["text"] for doc in documents]))

# 5. Store. "Upsert" replaces points with the same id, so re-running adds no duplicates.
client.upsert(
    COLLECTION,
    wait=True,
    points=[
        PointStruct(id=doc["id"], vector=vector.tolist(), payload={"text": doc["text"]})
        for doc, vector in zip(documents, vectors)
    ],
)

count = client.count(COLLECTION).count
print(f'Stored {len(documents)} documents. "{COLLECTION}" now has {count} points.')
