"""Step 3c: Parent-child chunks. Search small children, because one idea per chunk is easier to match.
Then give the LLM the bigger parent, because it needs the text around that idea to answer well.
"""

from chunking import label_of, load_sections, numbered, save, split

PARENT_SIZE = 400  # words
CHILD_SIZE = 40

make_parent = numbered("parent")
make_child = numbered("parent-child")
parents, children = [], []

for section in load_sections():
    label = label_of(section)
    for body in split(section["text"], PARENT_SIZE):
        parent = make_parent(section, f"{label}\n{body}")
        parents.append(parent)
        for small in split(body, CHILD_SIZE):
            children.append(make_child(section, f"{label}\n{small}", parent["id"]))  # each child knows its parent

save("parents", parents)  # looked up by id, never embedded
save("parent-child", children)  # embedded and searched
