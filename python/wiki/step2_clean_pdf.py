"""Step 2, second source: clean the PDF text and give it the same shape as the Wikipedia articles.

A PDF only knows where each line is printed, so its lines have to be joined back into paragraphs.
"""

import json
import re

from chunking import DATA

OUTPUT = DATA / "2-clean-pdf.json"
PAGE_HEADER = r"^Artemis I Press Kit Back to Table of Contents \d+\s*"
CONTENTS_PAGE = 2
# People's phone numbers and emails, and lists of links: not needed for answers
SKIP = {"Contacts", "Additional Multimedia Materials"}

raw = json.loads((DATA / "1-raw-pdf.json").read_text("utf-8"))
title, url, pages = raw["title"], raw["url"], raw["pages"]
known_words = set(re.findall(r"[a-z]+", " ".join(pages).lower()))


def mend(match: re.Match) -> str:
    """U+FFFE marks a word cut at the end of a line. "sur|face" is one word, because "surface" is used
    elsewhere in the document. "high|speed" isn't, so it gets its hyphen back.
    """
    start, end = match.groups()
    return start + end if (start + end).lower() in known_words else f"{start}-{end}"


def clean_page(page: str) -> str:
    page = re.sub(PAGE_HEADER, "", page).replace("\r\n", "\n")
    page = re.sub("([A-Za-z]+)\ufffe([A-Za-z]+)", mend, page)
    page = re.sub(r" \n(?!•)", " ", page)  # a line ending with a space continues on the next line
    page = re.sub("[ \t\u00a0\u202f]+", " ", page)
    return "\n".join(line.strip() for line in page.split("\n") if line.strip())


# The contents page says where each section starts: "Countdown Timeline 12"
contents = re.findall(r"^(.+?) (\d+)\r?$", pages[CONTENTS_PAGE - 1], flags=re.MULTILINE)

sections = []
for number, text in enumerate(pages, 1):
    headings = [heading for heading, start in contents if int(start) <= number]
    if not headings or headings[-1] in SKIP:  # no heading: the cover and the contents page
        continue
    # The link opens the PDF at this page
    sections.append({"heading": headings[-1], "text": clean_page(text), "url": f"{url}#page={number}"})

OUTPUT.write_text(
    json.dumps([{"title": title, "url": url, "sections": sections}], indent=2, ensure_ascii=False) + "\n", "utf-8"
)
print(f"{title}: kept {len(sections)} of {len(pages)} pages, saved to {OUTPUT.name}")
