"""Step 7: Generate. The whole pipeline: rewrite the question, retrieve the best texts, answer from them.

python step7_generate.py "Why was Cassini destroyed?"
python step7_generate.py "What is Chandrayaan-3?" "When did it land?"     each question can follow the one before
"""

import sys

from generation import answer

if len(sys.argv) < 2:
    raise SystemExit('Add a question: step7_generate.py "Why was Cassini destroyed?"')

history = []
for question in sys.argv[1:]:
    result = answer(question, history)
    print(f"Question: {question}")
    if result["query"] != question:
        print(f"Searched for: {result['query']}")
    print(f"\n{result['text']}\n")
    for source in result["sources"]:
        print(f"[{source['number']}] {source['title']} > {source['heading']}\n    {source['url']}")
    print()
    history.append({"question": question, "answer": result["text"]})
