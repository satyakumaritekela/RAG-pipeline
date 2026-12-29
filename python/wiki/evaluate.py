"""Compare the chunking methods: ask every test question and see how high a correct chunk is ranked.

python step4_embed.py all minilm && python evaluate.py minilm
"""

import argparse
import json

import numpy as np
from chunking import DATA, count_words
from embedding import DEFAULT_MODEL, MODELS, embed_questions

TOP = 5


def read(path: str):
    return json.loads((DATA / path).read_text("utf-8"))


parser = argparse.ArgumentParser()
parser.add_argument("model", nargs="?", default=DEFAULT_MODEL, choices=MODELS)
model = parser.parse_args().model

tests = read("questions.json")
questions = embed_questions([test["question"] for test in tests], model)
parents = {parent["id"]: parent["text"] for parent in read("chunks/parents.json")}

print(f"{len(tests)} questions, model {model}")
print(f"{'method':<14}{'chunks':>7}{'first':>7}{f'top {TOP}':>7}{'MRR':>7}{'words for the LLM':>19}  ranks")
for method in ["fixed", "sliding", "structured", "parent-child", "semantic"]:
    if not (DATA / f"embeddings/{model}/{method}.json").exists():
        continue
    chunks, rows = read(f"chunks/{method}.json"), read(f"embeddings/{model}/{method}.json")
    if [row["id"] for row in rows] != [chunk["id"] for chunk in chunks]:
        raise SystemExit(f"The {method} chunks have changed. Embed them again.")
    scores = questions @ np.array([row["vector"] for row in rows]).T

    ranks, words = [], 0
    for test, score in zip(tests, scores):
        best_first = [chunks[i] for i in np.argsort(-score)]
        # What the LLM would read, best first. Several children can share a parent: count it once.
        texts = list(dict.fromkeys(parents[c["parent"]] if "parent" in c else c["text"] for c in best_first))
        words += sum(count_words(text) for text in texts[:TOP])
        found = (i for i, text in enumerate(texts, 1) if any(quote in text for quote in test["evidence"]))
        ranks.append(next(found, 0))  # 0: never found

    first = sum(rank == 1 for rank in ranks)
    top = sum(1 <= rank <= TOP for rank in ranks)
    # Mean reciprocal rank: 1 for first place, 1/2 for second, 1/3 for third... 1.00 is perfect
    mrr = sum(1 / rank for rank in ranks if rank) / len(ranks)
    print(f"{method:<14}{len(chunks):>7}{first:>7}{top:>7}{mrr:>7.2f}{words / len(tests):>19.0f}  {' '.join(map(str, ranks))}")
