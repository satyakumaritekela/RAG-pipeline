"""Step 7: Generate. The whole pipeline: retrieve the best texts, then let the LLM answer from them.

python step7_generate.py "Why was Cassini destroyed?"
"""

import sys

from generation import answer

question = " ".join(sys.argv[1:])
result = answer(question)

print(f"Question: {question}\n\n{result['text']}\n")
for source in result["sources"]:
    print(f"[{source['number']}] {source['title']} > {source['heading']}\n    {source['url']}")
