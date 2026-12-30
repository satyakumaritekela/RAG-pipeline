"""Step 5: Store. Save every child vector in Qdrant with its grounding information: the text the answer
must be based on, and where that text came from.
"""

import json
import sys
import uuid
from pathlib import Path

from qdrant_client.models import Distance, Filter, HasIdCondition, PayloadSchemaType, PointStruct, VectorParams

from chunking import DATA
from embedding import DEFAULT_MODEL

sys.path.append(str(Path(__file__).resolve().parents[1]))
from connection import connect  # noqa: E402  (python/connection.py, one folder up)

COLLECTION = "wiki"
BATCH_SIZE = 128


def read(path: str):
    return json.loads((DATA / path).read_text("utf-8"))


def read_both(folder: str, name: str) -> list[dict]:
    """Wikipedia and the PDF go into one collection, so one search covers both."""
    return read(f"{folder}/{name}.json") + read(f"{folder}/pdf-{name}.json")


chunks = read_both("chunks", "parent-child")
rows = read_both(f"embeddings/{DEFAULT_MODEL}", "parent-child")
if [row["id"] for row in rows] != [chunk["id"] for chunk in chunks]:
    raise SystemExit("The chunks have changed. Run step 4 again first.")
parents = {parent["id"]: parent["text"] for parent in read_both("chunks", "parents")}
revisions = {article["title"]: article["revision"] for article in read("2-clean.json")}



def source_url(chunk: dict) -> str:
    """The exact source: the PDF's page, or the version of the article that was used, because articles change."""
    revision = revisions.get(chunk["title"])
    return f"{chunk['url']}?oldid={revision}" if revision else chunk["url"]


points = [
    PointStruct(
        # Qdrant ids must be numbers or UUIDs. The same chunk always gets the same UUID, so running again
        # replaces its point instead of adding a copy.
        id=str(uuid.uuid5(uuid.NAMESPACE_URL, chunk["id"])),
        vector=row["vector"],
        payload={
            "title": chunk["title"],
            "heading": chunk["heading"],
            "url": source_url(chunk),
            "text": chunk["text"],  # the small piece that was searched
            "parentId": chunk["parent"],
            "parentText": parents[chunk["parent"]],  # the bigger piece the LLM will read
        },
    )
    for chunk, row in zip(chunks, rows)
]

# Create the collection only if it doesn't exist yet
client = connect()
exists = client.collection_exists(COLLECTION)
if not exists:
    client.create_collection(
        COLLECTION,
        vectors_config=VectorParams(size=len(rows[0]["vector"]), distance=Distance.COSINE),
    )
print(f'Collection "{COLLECTION}" {"already exists" if exists else "created"}.')
# Step 6 groups the results by parent. Qdrant needs an index on that field, like a database column.
client.create_payload_index(COLLECTION, "parentId", field_schema=PayloadSchemaType.KEYWORD, wait=True)

for start in range(0, len(points), BATCH_SIZE):
    client.upsert(COLLECTION, wait=True, points=points[start : start + BATCH_SIZE])

# If the chunks changed since last time, remove the points that no longer belong to any chunk
client.delete(
    COLLECTION,
    wait=True,
    points_selector=Filter(must_not=[HasIdCondition(has_id=[point.id for point in points])]),
)

print(f'Stored {len(points)} chunks. "{COLLECTION}" now has {client.count(COLLECTION).count} points.')
