import fs from "fs/promises";
import { parsePdf } from "./pdfParser";
import { chunkPages } from "./chunker";
import { embedBatch } from "./ollama";
import {
  createDocumentVersion,
  markVersionReady,
  markVersionFailed,
  setActiveVersion,
  hardDeletePreviousVersions,
  insertChunks,
} from "../db/queries";

// Runs ingestion for a newly-uploaded file. Called synchronously from the
// upload route (see routes/documents.ts) and awaited before responding, so
// the client's upload request only resolves once the document is actually
// searchable — no polling needed for a take-home's document sizes, and no
// window where a "ready" document silently has zero chunks.
export async function ingestVersion(params: {
  documentId: string;
  userId: string;
  versionId: string;
  filePath: string;
}) {
  const { documentId, userId, versionId, filePath } = params;
  try {
    const buffer = await fs.readFile(filePath);
    const pages = await parsePdf(buffer);
    const chunks = chunkPages(pages);

    if (chunks.length === 0) {
      await markVersionFailed(versionId, "No extractable text found in this PDF.");
      return;
    }

    const embeddings = await embedBatch(chunks.map((c) => c.content));

    await insertChunks(
      chunks.map((c, i) => ({
        documentVersionId: versionId,
        userId,
        chunkIndex: i,
        pageNumber: c.pageNumber,
        content: c.content,
        embedding: embeddings[i],
      }))
    );

    await markVersionReady(versionId, pages.length);

    // Flip the document's pointer to the new version, then hard-delete every
    // other version: old chunks, old vectors, old file. This is what makes
    // "I can't have answers coming from the old one" and "when I delete
    // something, I expect it to be gone" true for re-uploads, not just for
    // explicit deletes.
    await setActiveVersion(documentId, versionId);
    const removed = await hardDeletePreviousVersions(documentId, versionId);
    await Promise.all(
      removed.map((v) => fs.unlink(v.storage_path).catch(() => undefined))
    );
  } catch (err) {
    await markVersionFailed(versionId, err instanceof Error ? err.message : "Unknown ingestion error");
    throw err;
  }
}
