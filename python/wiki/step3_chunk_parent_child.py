"""Step 3c: Parent-child chunks. Search small children, because one idea per chunk is easier to match.
Then give the LLM the bigger parent, because it needs the text around that idea to answer well.
"""

from chunking import label_of, load_sections, numbered, save, split

PARENT_SIZE = 400  # words
CHILD_SIZE = 40

# Each source gets its own files, so the chunking experiment stays Wikipedia only
SOURCES = {"2-clean.json": "", "2-clean-pdf.json": "pdf-"}

for file, prefix in SOURCES.items():
    make_parent = numbered("parent")
    make_child = numbered("parent-child")
    parents, children = [], []

    for section in load_sections(file):
        label = label_of(section)
        for body in split(section["text"], PARENT_SIZE):
            parent = make_parent(section, f"{label}\n{body}")
            parents.append(parent)
            for small in split(body, CHILD_SIZE):
                # each child knows its parent
                children.append(make_child(section, f"{label}\n{small}", parent["id"]))

    save(f"{prefix}parents", parents)  # looked up by id, never embedded
    save(f"{prefix}parent-child", children)  # embedded and searched
