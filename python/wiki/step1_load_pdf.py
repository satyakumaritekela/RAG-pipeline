"""Step 1, second source: download a PDF and take the text out of every page."""

import json
from urllib.request import urlopen

import pypdfium2

from chunking import DATA

TITLE = "Artemis I Press Kit"
URL = "https://www.nasa.gov/wp-content/uploads/static/artemis-i-press-kit/img/Artemis%20I_Press%20Kit.pdf"
OUTPUT = DATA / "1-raw-pdf.json"

with urlopen(URL, timeout=60) as response:  # raises an error if the request fails
    pdf = pypdfium2.PdfDocument(response.read())
# Keep the pages apart: the page number is this source's citation
pages = [page.get_textpage().get_text_range() for page in pdf]

OUTPUT.write_text(json.dumps({"title": TITLE, "url": URL, "pages": pages}, indent=2, ensure_ascii=False) + "\n", "utf-8")
print(f"{TITLE}: {len(pages)} pages, {len(' '.join(pages).split())} words, saved to {OUTPUT.name}")
