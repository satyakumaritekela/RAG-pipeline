"""Step 3b: Structured (recursive) chunks. Keep a section whole if it fits. If not, split it into
paragraphs, then sentences, then words, and only go to the next one for a piece that is still too long.
"""

import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data" / "wiki"
INPUT = DATA / "2-clean.json"
OUTPUT = DATA / "chunks"
SIZE = 130  # words, the same as the fixed-size chunks, so the comparison is fair

# From the biggest natural break to the smallest: where to split, and what to join with
BREAKS = [
    (r"\n", "\n"),  # paragraph
    # Sentence: a full stop, then a capital letter. "U.S. Navy" and "John F. Kennedy" stay together.
    (r"""(?:(?<=[a-z0-9)%"][.!?])|(?<=[.!?]["”)]))\s+(?=["“(]?[A-Z])""", " "),
    (r"\s+", " "),  # word: the last resort
]


def count_words(text: str) -> int:
    return len(text.split())


def split(text: str, size: int, level: int = 0) -> list[str]:
    if count_words(text) <= size or level == len(BREAKS):
        return [text]

    at, joiner = BREAKS[level]
    pieces = [small for piece in re.split(at, text) for small in split(piece, size, level + 1)]

    # Join neighbours again while they fit, or every sentence would become its own chunk
    chunks: list[str] = []
    for piece in pieces:
        if chunks and count_words(chunks[-1]) + count_words(piece) <= size:
            chunks[-1] += joiner + piece
        else:
            chunks.append(piece)
    return chunks


chunks = []
for article in json.loads(INPUT.read_text("utf-8")):
    title, i = article["title"], 0
    for section in article["sections"]:
        # The label says what "it" or "the rover" means, and is embedded together with the text
        heading = section["heading"]
        label = f"{title} > {heading}"
        for body in split(section["text"], SIZE - count_words(label)):
            chunks.append(
                {
                    "id": f"structured/{title}/{i}",
                    "title": title,
                    "heading": heading,
                    "url": article["url"],
                    "text": f"{label}\n{body}",
                }
            )
            i += 1

OUTPUT.mkdir(exist_ok=True)
(OUTPUT / "structured.json").write_text(json.dumps(chunks, indent=2, ensure_ascii=False) + "\n", "utf-8")
print(f"structured: {len(chunks)} chunks of up to {SIZE} words")
