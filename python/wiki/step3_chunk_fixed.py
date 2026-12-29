"""Step 3a: Fixed-size chunks. Cut every article after a set number of words, ignoring its structure.

This is the baseline that the smarter methods have to beat.
"""

import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data" / "wiki"
INPUT = DATA / "2-clean.json"
OUTPUT = DATA / "chunks"

# The embedding model reads 256 tokens (pieces of words) and ignores the rest. 130 words stay under that
# for almost all of this text.
SIZE = 130
METHODS = {
    "fixed": 0,
    "sliding": 30,  # same size, but each chunk repeats the last 30 words of the one before
}


def chunk(words: list[str], size: int, overlap: int) -> list[str]:
    if overlap >= size:
        raise ValueError("overlap must be smaller than size")  # or the loop never ends
    chunks = []
    for start in range(0, len(words), size - overlap):
        chunks.append(" ".join(words[start : start + size]))
        if start + size >= len(words):
            break  # the last words are in; don't add a tiny repeat
    return chunks


articles = json.loads(INPUT.read_text("utf-8"))
OUTPUT.mkdir(exist_ok=True)

for name, overlap in METHODS.items():
    chunks = []
    for article in articles:
        words = "\n".join(section["text"] for section in article["sections"]).split()
        for i, text in enumerate(chunk(words, SIZE, overlap)):
            title = article["title"]
            chunks.append({"id": f"{name}/{title}/{i}", "title": title, "url": article["url"], "text": text})
    (OUTPUT / f"{name}.json").write_text(json.dumps(chunks, indent=2, ensure_ascii=False) + "\n", "utf-8")
    print(f"{name}: {len(chunks)} chunks of up to {SIZE} words, overlap {overlap}")
