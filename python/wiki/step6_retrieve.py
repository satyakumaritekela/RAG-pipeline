"""Step 6: Retrieve. Ask a question and see which texts the LLM would get.

python step6_retrieve.py "Why was Cassini destroyed?"
"""

import sys

from chunking import count_words
from retrieval import retrieve

question = " ".join(sys.argv[1:])
sources = retrieve(question)

print(f"Question: {question}\n")
if not sources:
    print("Nothing in the documents is close enough to this question.")
for i, source in enumerate(sources, 1):
    print(f"[{i}] {source['score']:.3f}  {source['title']} > {source['heading']}")
    print("    " + " ".join(source["text"].split("\n")[1:]))  # without the label, which is printed above
    print(f"    {source['url']}  (the LLM gets {count_words(source['parentText'])} words)\n")
