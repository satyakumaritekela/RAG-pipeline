// Step 3c: Parent-child chunks. Search small children, because one idea per chunk is easier to match.
// Then give the LLM the bigger parent, because it needs the text around that idea to answer well.
import { labelOf, loadSections, numbered, save, split, type Chunk } from "./chunking.js";

const PARENT_SIZE = 400; // words
const CHILD_SIZE = 40;

const makeParent = numbered("parent");
const makeChild = numbered("parent-child");
const parents: Chunk[] = [];
const children: Chunk[] = [];

for (const section of await loadSections()) {
  const label = labelOf(section);
  for (const body of split(section.text, PARENT_SIZE)) {
    const parent = makeParent(section, `${label}\n${body}`);
    parents.push(parent);
    for (const small of split(body, CHILD_SIZE)) {
      children.push(makeChild(section, `${label}\n${small}`, parent.id)); // each child knows its parent
    }
  }
}
await save("parents", parents); // looked up by id, never embedded
await save("parent-child", children); // embedded and searched
