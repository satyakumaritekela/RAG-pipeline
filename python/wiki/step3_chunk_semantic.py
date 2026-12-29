"""Step 3d: Semantic chunks. Embed every sentence and start a new chunk where the meaning changes most."""

from collections import defaultdict

from chunking import SIZE, count_words, label_of, load_sections, numbered, save, split, to_sentences
from embedding import embed

CUT_SHARE = 0.3  # in each article, cut at the 30% of places where neighbours are least alike

sections = load_sections()
for section in sections:
    section["limit"] = SIZE - count_words(label_of(section))
    # A sentence longer than a whole chunk still has to be split
    section["sentences"] = [
        piece for sentence in to_sentences(section["text"]) for piece in split(sentence, section["limit"])
    ]

vectors = iter(embed([sentence for section in sections for sentence in section["sentences"]], "minilm"))

by_article = defaultdict(list)
for section in sections:
    own = [next(vectors) for _ in section["sentences"]]
    # similarities[i]: how alike sentence i and the one before it are, in the same section
    section["similarities"] = [1.0] + [float(before @ after) for before, after in zip(own, own[1:])]
    by_article[section["title"]] += section["similarities"][1:]
thresholds = {title: sorted(all_)[int(len(all_) * CUT_SHARE)] for title, all_ in by_article.items()}

make = numbered("semantic")
chunks = []
for section in sections:
    bodies: list[str] = []
    for sentence, similarity in zip(section["sentences"], section["similarities"]):
        new_topic = similarity < thresholds[section["title"]]
        if not bodies or new_topic or count_words(bodies[-1]) + count_words(sentence) > section["limit"]:
            bodies.append(sentence)
        else:
            bodies[-1] += " " + sentence
    chunks += [make(section, f"{label_of(section)}\n{body}") for body in bodies]
save("semantic", chunks)
