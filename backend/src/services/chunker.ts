import { PageContent } from "./pdfParser";

export interface Chunk {
  pageNumber: number | null;
  content: string;
}

const CHUNK_SIZE = 1000; // characters, not tokens — simple and good enough for a 1-2B local model's context
const OVERLAP = 150;

// Splits each page's text into overlapping windows. We chunk per-page (never
// across a page boundary) specifically so every chunk can carry one accurate
// page_number for citations — "see where each answer came from" was the
// single most emphasized requirement in the brief, so citation accuracy
// trumps slightly more optimal chunk boundaries.
export function chunkPages(pages: PageContent[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const page of pages) {
    const text = page.text.trim();
    if (!text) continue;

    if (text.length <= CHUNK_SIZE) {
      chunks.push({ pageNumber: page.pageNumber, content: text });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + CHUNK_SIZE, text.length);
      const slice = text.slice(start, end).trim();
      if (slice) chunks.push({ pageNumber: page.pageNumber, content: slice });
      if (end === text.length) break;
      start = end - OVERLAP;
    }
  }
  return chunks;
}
