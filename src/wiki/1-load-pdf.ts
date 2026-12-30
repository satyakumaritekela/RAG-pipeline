// Step 1, second source: download a PDF and take the text out of every page.
import { writeFile } from "node:fs/promises";
import { PDFiumLibrary } from "@hyzyla/pdfium";

const TITLE = "Artemis I Press Kit";
const URL = "https://www.nasa.gov/wp-content/uploads/static/artemis-i-press-kit/img/Artemis%20I_Press%20Kit.pdf";
const OUTPUT = "data/wiki/1-raw-pdf.json";

const response = await fetch(URL, { signal: AbortSignal.timeout(60_000) });
if (!response.ok) throw new Error(`NASA answered ${response.status}`);

const library = await PDFiumLibrary.init();
const pdf = await library.loadDocument(new Uint8Array(await response.arrayBuffer()));
// Keep the pages apart: the page number is this source's citation
const pages = [...pdf.pages()].map((page) => page.getText());
pdf.destroy();
library.destroy();

await writeFile(OUTPUT, JSON.stringify({ title: TITLE, url: URL, pages }, null, 2) + "\n");
console.log(`${TITLE}: ${pages.length} pages, ${pages.join(" ").split(/\s+/).length} words, saved to ${OUTPUT}`);
