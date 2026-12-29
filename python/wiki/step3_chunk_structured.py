"""Step 3b: Structured (recursive) chunks. Keep a section whole if it fits. If not, split it into
paragraphs, then sentences, then words. The splitting itself is `split` in chunking.py.
"""

from chunking import SIZE, count_words, label_of, load_sections, numbered, save, split

make = numbered("structured")
chunks = []
for section in load_sections():
    label = label_of(section)
    for body in split(section["text"], SIZE - count_words(label)):
        chunks.append(make(section, f"{label}\n{body}"))
save("structured", chunks)
