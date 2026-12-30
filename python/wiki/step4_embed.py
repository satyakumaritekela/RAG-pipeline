"""Step 4: Embed. Turn every chunk into a vector and save it next to the chunk's id.

python step4_embed.py                     the chosen method and model, for both sources
python step4_embed.py semantic arctic     another method or model, or "all" methods
"""

import argparse
import json

from chunking import DATA
from embedding import DEFAULT_MODEL, MODELS, embed

METHODS = ["fixed", "sliding", "structured", "parent-child", "semantic"]
CHOSEN = ["parent-child", "pdf-parent-child"]

parser = argparse.ArgumentParser()
parser.add_argument("method", nargs="?", default="chosen", choices=[*METHODS, "all", "chosen"])
parser.add_argument("model", nargs="?", default=DEFAULT_MODEL, choices=MODELS)
args = parser.parse_args()

folder = DATA / "embeddings" / args.model
folder.mkdir(parents=True, exist_ok=True)

for name in {"all": METHODS, "chosen": CHOSEN}.get(args.method, [args.method]):
    chunks = json.loads((DATA / "chunks" / f"{name}.json").read_text("utf-8"))
    vectors = embed([chunk["text"] for chunk in chunks], args.model)
    # Six decimals are plenty for searching and make the file much smaller
    rows = [
        json.dumps({"id": chunk["id"], "vector": [round(float(value), 6) for value in vector]}, ensure_ascii=False)
        for chunk, vector in zip(chunks, vectors)
    ]
    (folder / f"{name}.json").write_text("[\n" + ",\n".join(rows) + "\n]\n", "utf-8")
    print(f"{name}: {len(rows)} vectors of {len(vectors[0])} numbers, model {args.model}")
