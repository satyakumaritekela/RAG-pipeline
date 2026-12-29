"""Finds the texts that can answer a question. Step 7 uses this too."""

import sys
from pathlib import Path

from embedding import DEFAULT_MODEL, embed_questions

sys.path.append(str(Path(__file__).resolve().parents[1]))
from connection import connect  # noqa: E402  (python/connection.py, one folder up)

COLLECTION = "wiki"
LIMIT = 5  # parent texts for the LLM
# Measured with MiniLM: unrelated questions scored 0.25 at most, correct texts 0.50 at least.
# Another model needs its own number.
MIN_SCORE = 0.35


def retrieve(question: str) -> list[dict]:
    # 1. Clean the question
    query = " ".join(question.split())
    if not query:
        raise ValueError("The question is empty.")

    # 2. Embed it with the same model as the chunks
    vector = embed_questions([query], DEFAULT_MODEL)[0]

    # 3. Search the children, but take only the best one from each parent. Otherwise the LLM could get
    #    the same parent text several times.
    groups = connect().query_points_groups(
        COLLECTION,
        query=vector.tolist(),
        group_by="parentId",
        group_size=1,
        limit=LIMIT,
        score_threshold=MIN_SCORE,  # return nothing rather than something unrelated
        with_payload=True,
    ).groups

    # 4. Keep what the LLM and the reader need
    sources = []
    for group in groups:
        best = group.hits[0]
        sources.append(
            {
                "score": best.score,
                "title": best.payload["title"],
                "heading": best.payload["heading"],
                # the exact version of the article that was stored
                "url": f"{best.payload['url']}?oldid={best.payload['revision']}",
                "text": best.payload["text"],  # the small child that matched
                "parentText": best.payload["parentText"],  # what the LLM reads
            }
        )
    return sources
