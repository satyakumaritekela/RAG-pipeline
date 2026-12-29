"""Step 2: Clean. Split each article into sections and remove what can't help answer a question.

Each section keeps its full heading, such as "Mission > Launch", because step 3 needs it.
"""

import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data" / "wiki"
INPUT = DATA / "1-raw.json"
OUTPUT = DATA / "2-clean.json"

# These hold links and book lists, not facts. Everything inside them goes too.
SKIP = {"See also", "References", "External links", "Further reading", "Notes", "Sources"}


def clean_text(text: str) -> str:
    """Fix the characters without changing any words."""
    text = re.sub("[\u00ad\ufeff]", "", text)  # invisible characters that split words: "concen-tra-tions"
    text = text.replace("\u2011", "-")  # special hyphen, looks the same as "-" but doesn't match it
    text = re.sub("[ \t\u00a0\u202f]+", " ", text)  # several or special spaces become one normal space
    paragraphs = [paragraph.strip() for paragraph in text.split("\n") if paragraph.strip()]

    # "The flight directors were:" with nothing after it: the table is missing from the plain text.
    while paragraphs and paragraphs[-1].endswith(":"):
        paragraphs.pop()
    return "\n".join(paragraphs)


def to_sections(text: str) -> list[dict]:
    # Splitting on "== Heading ==" gives: intro, marks, heading, body, marks, heading, body, ...
    parts = re.split(r"^(={2,}) (.+?) \1$", text, flags=re.MULTILINE)
    sections = [{"heading": "Introduction", "text": clean_text(parts[0])}]
    path: list[str] = []

    for marks, heading, body in zip(parts[1::3], parts[2::3], parts[3::3]):
        level = len(marks) - 2  # "==" is level 0, "===" is level 1
        path = path[:level] + [heading]
        if SKIP.intersection(path):
            continue
        sections.append({"heading": " > ".join(path), "text": clean_text(body)})
    return [section for section in sections if section["text"]]


cleaned = []
for article in json.loads(INPUT.read_text("utf-8")):
    text = article.pop("text")
    sections = to_sections(text)
    after = sum(len(section["text"].split()) for section in sections)
    print(f"{article['title']}: {len(sections)} sections, {len(text.split())} -> {after} words")
    cleaned.append({**article, "sections": sections})

OUTPUT.write_text(json.dumps(cleaned, indent=2, ensure_ascii=False) + "\n", "utf-8")
print(f"Saved {len(cleaned)} articles to {OUTPUT.name}")
