import json
import re
from urllib.request import urlopen

from fastembed import TextEmbedding
from qdrant_client.models import Distance, PointStruct, VectorParams

from connection import connect

# English quotes from Goodreads, collected by Abirate (CC BY 4.0). Pinned to one version.
DATASET = (
    "https://huggingface.co/datasets/Abirate/english_quotes/resolve/"
    "7b544c4920a8be268b48b403c188acf0a462051b/quotes.jsonl"
)
COLLECTION = "quotes"
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
VECTOR_SIZE = 384
BATCH_SIZE = 64

# Some rows were saved with the wrong encoding: "Donâ€™t" should be "Don’t".
# Turn each broken character group back into its original bytes, then read them as UTF-8.
BYTE_OF = {}
for byte in range(0x80, 0x100):
    try:
        BYTE_OF[bytes([byte]).decode("cp1252")] = byte
    except UnicodeDecodeError:  # five bytes have no cp1252 character
        BYTE_OF[chr(byte)] = byte
TAIL = "[" + "".join(char for char, byte in BYTE_OF.items() if byte < 0xC0) + "]"
BROKEN = re.compile(f"[Â-ß]{TAIL}|[à-ï]{TAIL}{{2}}|[ð-ô]{TAIL}{{3}}")


def repair(text: str) -> str:
    def fix(match: re.Match) -> str:
        try:
            return bytes(BYTE_OF[char] for char in match.group()).decode("utf-8")
        except UnicodeDecodeError:
            return match.group()

    return BROKEN.sub(fix, text.replace("â€\ufffd", "”"))


# 1. Load
with urlopen(DATASET) as response:
    rows = [json.loads(line) for line in response if line.strip()]

# 2. Clean: tidy spaces, remove outer quote marks and trailing commas, repair broken characters,
#    then drop duplicates and anything empty or beyond repair
seen = set()
quotes = []
for row in rows:
    text = " ".join(row["quote"].split()).removeprefix("“").removesuffix("”")
    text = repair(text).strip()
    author = repair(" ".join(row["author"].split()).removesuffix(","))
    key = re.sub(r"[\W_]+", "", text.lower())
    if not key or key in seen or "\ufffd" in text + author:
        continue
    seen.add(key)
    quotes.append({"text": text, "author": author, "tags": row["tags"]})
print(f"Loaded {len(rows)} quotes, kept {len(quotes)} after cleaning.")

# 3. Chunk: not needed, because one quote is already one short, complete idea

# 4. Create the collection
client = connect()
if not client.collection_exists(COLLECTION):
    client.create_collection(
        COLLECTION,
        vectors_config=VectorParams(size=VECTOR_SIZE, distance=Distance.COSINE),
    )

# 5. Embed and store, one batch at a time
model = TextEmbedding(MODEL)
for start in range(0, len(quotes), BATCH_SIZE):
    batch = quotes[start : start + BATCH_SIZE]
    vectors = model.embed([quote["text"] for quote in batch])
    client.upsert(
        COLLECTION,
        wait=True,
        points=[
            PointStruct(id=start + i + 1, vector=vector.tolist(), payload=quote)
            for i, (quote, vector) in enumerate(zip(batch, vectors))
        ],
    )

print(f'"{COLLECTION}" now has {client.count(COLLECTION).count} points.')
