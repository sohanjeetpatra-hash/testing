// PDF text extraction with a best-effort table reconstruction.
//
// Honest limitation (documented in the README): this is a heuristic, not a
// real table model. It clusters text items on each page into rows by their
// y-coordinate and into columns by x-coordinate gaps, then renders each row
// as pipe-separated cells. That recovers the row/column *shape* of most
// simple tables (the kind produced by Word/Google Docs/Excel-exported PDFs)
// well enough for retrieval, but it will mangle merged cells, multi-line
// cells, and tables with rotated or overlapping text. A production version
// would use a layout model (e.g. a vision-based table detector); we didn't
// build that in 48 hours, and said so rather than quietly shipping
// something that silently drops tables (pdf-parse-only, which we tried
// first, does exactly that — see ai-docs/AI_MISTAKES.md).

import { createRequire } from "module";
const require = createRequire(__filename);
// legacy build runs in plain Node without DOM/worker setup
const pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js");

export interface PageContent {
  pageNumber: number;
  text: string;
}

interface TextItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

function reconstructPage(items: TextItem[]): string {
  if (items.length === 0) return "";

  // Group into rows: items whose y-centers are within a small tolerance.
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: TextItem[][] = [];
  const Y_TOLERANCE = 3;
  for (const item of sorted) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - item.y) <= Y_TOLERANCE) {
      row.push(item);
    } else {
      rows.push([item]);
    }
  }

  const lines: string[] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    // Detect column gaps: if consecutive items are far apart relative to
    // typical character width, treat it as a table-like row and join cells
    // with " | "; otherwise join as normal prose with spaces.
    let maxGap = 0;
    for (let i = 1; i < row.length; i++) {
      const gap = row[i].x - (row[i - 1].x + row[i - 1].width);
      maxGap = Math.max(maxGap, gap);
    }
    const looksTabular = row.length > 2 && maxGap > 18;
    if (looksTabular) {
      const cells: string[] = [];
      let current = row[0].str;
      for (let i = 1; i < row.length; i++) {
        const gap = row[i].x - (row[i - 1].x + row[i - 1].width);
        if (gap > 18) {
          cells.push(current.trim());
          current = row[i].str;
        } else {
          current += row[i].str;
        }
      }
      cells.push(current.trim());
      lines.push(cells.filter(Boolean).join(" | "));
    } else {
      lines.push(row.map((i) => i.str).join(""));
    }
  }
  return lines.join("\n");
}

export async function parsePdf(buffer: Buffer): Promise<PageContent[]> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const doc = await loadingTask.promise;
  const pages: PageContent[] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1 });

    const items: TextItem[] = content.items
      .filter((it: any) => typeof it.str === "string" && it.str.trim().length > 0)
      .map((it: any) => ({
        str: it.str,
        x: it.transform[4],
        // Flip to a top-down coordinate so "higher on the page" sorts first.
        y: viewport.height - it.transform[5],
        width: it.width ?? 0,
      }));

    const text = reconstructPage(items);
    pages.push({ pageNumber: pageNum, text });
  }

  return pages;
}
