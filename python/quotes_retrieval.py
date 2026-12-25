import sys

from fastembed import TextEmbedding

from connection import connect

COLLECTION = "quotes"
MODEL = "sentence-transformers/all-MiniLM-L6-v2"  # must be the same model as in quotes_indexing.py

question = " ".join(sys.argv[1:]).strip()
if not question:
    raise SystemExit(
        'Add a question: python python/quotes_retrieval.py "How do I deal with failure?"'
    )

question_vector = next(iter(TextEmbedding(MODEL).embed([question]))).tolist()
points = connect().query_points(
    COLLECTION, query=question_vector, limit=3, with_payload=True
).points

print(f"Question: {question}")
for point in points:
    print(f"{point.score:.3f}  {point.payload['text']} ({point.payload['author']})")
