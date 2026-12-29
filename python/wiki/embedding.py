"""Turns text into vectors. The same model must embed the chunks and the questions."""

import numpy as np
from fastembed import TextEmbedding

# Some models were trained with this sentence before every question, but not before chunks.
PREFIX = "Represent this sentence for searching relevant passages: "
MODELS = {
    "minilm": {"name": "sentence-transformers/all-MiniLM-L6-v2", "question_prefix": ""},
    "bge": {"name": "BAAI/bge-small-en-v1.5", "question_prefix": PREFIX},
    "arctic": {"name": "snowflake/snowflake-arctic-embed-s", "question_prefix": PREFIX},
}
DEFAULT_MODEL = "minilm"


def embed(texts: list[str], model: str) -> np.ndarray:
    vectors = np.array(list(TextEmbedding(MODELS[model]["name"]).embed(texts, batch_size=32)))
    # Give every vector length 1, so a dot product is the cosine similarity
    return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)


def embed_questions(questions: list[str], model: str) -> np.ndarray:
    return embed([MODELS[model]["question_prefix"] + question for question in questions], model)
