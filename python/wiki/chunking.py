"""Shared by the chunkers that follow the structure of the text."""

import json
import re
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data" / "wiki"
SIZE = 130  # words, the same limit for every method, so the comparison is fair

# From the biggest natural break to the smallest: where to split, and what to join with
PARAGRAPH = (r"\n", "\n")
# A full stop, then a capital letter. "U.S. Navy" and "John F. Kennedy" stay together.
SENTENCE = (r"""(?:(?<=[a-z0-9)%"][.!?])|(?<=[.!?]["”)]))\s+(?=["“(]?[A-Z])""", " ")
WORD = (r"\s+", " ")  # the last resort
BREAKS = [PARAGRAPH, SENTENCE, WORD]


def count_words(text: str) -> int:
    return len(text.split())


def split(text: str, size: int, level: int = 0) -> list[str]:
    """Recursive: a piece that is still too long is split again at the next smaller break."""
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


def to_sentences(text: str) -> list[str]:
    return [sentence for line in text.split("\n") for sentence in re.split(SENTENCE[0], line)]


def label_of(section: dict) -> str:
    """Says what "it" or "the rover" means, and is embedded together with the text."""
    return f"{section['title']} > {section['heading']}"


def load_sections(file: str = "2-clean.json") -> list[dict]:
    """A PDF section has its own url, with the page number. It replaces the url of the document."""
    articles = json.loads((DATA / file).read_text("utf-8"))
    return [
        {"title": article["title"], "url": article["url"], **section}
        for article in articles
        for section in article["sections"]
    ]


def numbered(method: str):
    """Every chunk gets a fixed id, such as "structured/Apollo 11/4", so running again replaces it."""
    count = Counter()

    def make(section: dict, text: str, parent: str | None = None) -> dict:
        title = section["title"]
        chunk = {
            "id": f"{method}/{title}/{count[title]}",
            "title": title,
            "heading": section["heading"],
            "url": section["url"],
            "text": text,
        }
        count[title] += 1
        return {**chunk, "parent": parent} if parent else chunk

    return make


def save(name: str, chunks: list[dict]) -> None:
    folder = DATA / "chunks"
    folder.mkdir(exist_ok=True)
    (folder / f"{name}.json").write_text(json.dumps(chunks, indent=2, ensure_ascii=False) + "\n", "utf-8")
    print(f"{name}: {len(chunks)} chunks")
