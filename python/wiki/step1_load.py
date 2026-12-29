"""Step 1: Load. Download each Wikipedia article as plain text and save it unchanged.

Keeping the raw text means later steps can be changed and re-run without downloading again.
"""

import json
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

API = "https://en.wikipedia.org/w/api.php"
DATA = Path(__file__).resolve().parents[2] / "data" / "wiki"
TITLES = DATA / "articles.json"
OUTPUT = DATA / "1-raw.json"
PAUSE = 2  # seconds between articles, to be polite to a free service
MAX_TRIES = 5


def get(url: str) -> dict:
    """429 means "too many requests": wait as long as Wikipedia asks, or a little longer each time."""
    # Wikipedia asks scripts to name themselves
    request = Request(url, headers={"User-Agent": "basic-rag-pipeline/1.0"})
    for attempt in range(1, MAX_TRIES + 1):
        try:
            with urlopen(request, timeout=30) as response:
                return json.load(response)
        except HTTPError as error:
            if error.code != 429 or attempt == MAX_TRIES:
                raise
            retry_after = error.headers.get("Retry-After", "")
            seconds = int(retry_after) if retry_after.isdigit() else 5 * attempt
            print(f"Wikipedia asked us to slow down. Waiting {seconds} seconds...")
            time.sleep(seconds)


def load(title: str) -> dict:
    params = {
        "action": "query",
        "format": "json",
        "formatversion": "2",
        "prop": "extracts|info",
        "explaintext": "1",  # plain text instead of HTML; headings look like "== History =="
        "inprop": "url",
        "redirects": "1",
        "titles": title,
    }
    page = get(f"{API}?{urlencode(params)}")["query"]["pages"][0]
    if not page.get("extract"):
        raise ValueError(f"{title}: no such article")
    return {
        "title": page["title"],
        "url": page["canonicalurl"],
        "revision": page["lastrevid"],
        "text": page["extract"],
    }


articles = []
for title in json.loads(TITLES.read_text("utf-8")):
    if articles:
        time.sleep(PAUSE)
    article = load(title)
    articles.append(article)
    print(f"{article['title']}: {len(article['text'].split())} words")

OUTPUT.write_text(json.dumps(articles, indent=2, ensure_ascii=False) + "\n", "utf-8")
print(f"Saved {len(articles)} articles to {OUTPUT.name}")
