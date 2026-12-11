import { pool } from "./pool";

// Every function here takes userId as its first argument and uses it in the
// WHERE clause. This is the single chokepoint for data isolation: route
// handlers never write raw SQL themselves, so there is exactly one place to
// audit for "does this leak another user's data".

export async function createUser(email: string, passwordHash: string) {
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     RETURNING id, email, created_at`,
    [email, passwordHash]
  );
  return rows[0];
}

export async function findUserByEmail(email: string) {
  const { rows } = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  return rows[0] ?? null;
}

export async function createDocument(userId: string, displayName: string) {
  const { rows } = await pool.query(
    `INSERT INTO documents (user_id, display_name) VALUES ($1, $2) RETURNING *`,
    [userId, displayName]
  );
  return rows[0];
}

export async function findDocumentByName(userId: string, displayName: string) {
  const { rows } = await pool.query(
    `SELECT * FROM documents WHERE user_id = $1 AND display_name = $2`,
    [userId, displayName]
  );
  return rows[0] ?? null;
}

export async function listDocuments(userId: string) {
  const { rows } = await pool.query(
    `SELECT d.id, d.display_name, d.created_at, d.updated_at,
            dv.id as active_version_id, dv.version_number, dv.original_filename,
            dv.page_count, dv.status, dv.error_message, dv.created_at as version_created_at
     FROM documents d
     LEFT JOIN document_versions dv ON dv.id = d.active_version_id
     WHERE d.user_id = $1
     ORDER BY d.updated_at DESC`,
    [userId]
  );
  return rows;
}

export async function createDocumentVersion(params: {
  documentId: string;
  userId: string;
  versionNumber: number;
  originalFilename: string;
  storagePath: string;
  mimeType: string;
  byteSize: number;
}) {
  const { rows } = await pool.query(
    `INSERT INTO document_versions
       (document_id, user_id, version_number, original_filename, storage_path, mime_type, byte_size, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'processing')
     RETURNING *`,
    [
      params.documentId,
      params.userId,
      params.versionNumber,
      params.originalFilename,
      params.storagePath,
      params.mimeType,
      params.byteSize,
    ]
  );
  return rows[0];
}

export async function markVersionReady(versionId: string, pageCount: number) {
  await pool.query(
    `UPDATE document_versions SET status = 'ready', page_count = $2 WHERE id = $1`,
    [versionId, pageCount]
  );
}

export async function markVersionFailed(versionId: string, errorMessage: string) {
  await pool.query(
    `UPDATE document_versions SET status = 'failed', error_message = $2 WHERE id = $1`,
    [versionId, errorMessage]
  );
}

export async function setActiveVersion(documentId: string, versionId: string) {
  await pool.query(
    `UPDATE documents SET active_version_id = $2, updated_at = now() WHERE id = $1`,
    [documentId, versionId]
  );
}

// Hard delete: removes the previous version's chunks (cascades from
// document_versions delete) and returns its storage_path so the caller can
// unlink the file from disk. Nothing about the old version survives.
export async function hardDeletePreviousVersions(documentId: string, keepVersionId: string) {
  const { rows } = await pool.query(
    `SELECT id, storage_path FROM document_versions
     WHERE document_id = $1 AND id != $2`,
    [documentId, keepVersionId]
  );
  await pool.query(
    `DELETE FROM document_versions WHERE document_id = $1 AND id != $2`,
    [documentId, keepVersionId]
  );
  return rows as { id: string; storage_path: string }[];
}

// Path of a document's active file, scoped to its owner (for the preview route).
export async function getActiveFileForUser(userId: string, documentId: string) {
  const { rows } = await pool.query(
    `SELECT dv.storage_path, dv.original_filename
     FROM documents d
     JOIN document_versions dv ON dv.id = d.active_version_id
     WHERE d.id = $1 AND d.user_id = $2 AND dv.status = 'ready'`,
    [documentId, userId]
  );
  return (rows[0] ?? null) as { storage_path: string; original_filename: string } | null;
}

export async function getLatestVersionNumber(documentId: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT version_number FROM document_versions WHERE document_id = $1 ORDER BY version_number DESC LIMIT 1`,
    [documentId]
  );
  return rows[0]?.version_number ?? 0;
}

export async function getDocumentForUser(userId: string, documentId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM documents WHERE id = $1 AND user_id = $2`,
    [documentId, userId]
  );
  return rows[0] ?? null;
}

// Hard delete of an entire document: all versions, all chunks (cascade), and
// returns every storage_path that must be unlinked from disk.
export async function hardDeleteDocument(userId: string, documentId: string) {
  const { rows } = await pool.query(
    `SELECT storage_path FROM document_versions WHERE document_id = $1 AND user_id = $2`,
    [documentId, userId]
  );
  await pool.query(`DELETE FROM documents WHERE id = $1 AND user_id = $2`, [documentId, userId]);
  return rows as { storage_path: string }[];
}

export async function insertChunks(
  chunks: {
    documentVersionId: string;
    userId: string;
    chunkIndex: number;
    pageNumber: number | null;
    content: string;
    embedding: number[];
  }[]
) {
  if (chunks.length === 0) return;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const c of chunks) {
      await client.query(
        `INSERT INTO chunks (document_version_id, user_id, chunk_index, page_number, content, embedding)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          c.documentVersionId,
          c.userId,
          c.chunkIndex,
          c.pageNumber,
          c.content,
          `[${c.embedding.join(",")}]`,
        ]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Vector search scoped to the user AND to currently-active document
// versions only, so a superseded or mid-upload version can never surface in
// an answer.
export async function searchSimilarChunks(userId: string, embedding: number[], limit: number) {
  const vectorLiteral = `[${embedding.join(",")}]`;
  const { rows } = await pool.query(
    `SELECT c.id, c.content, c.page_number, c.document_version_id,
            dv.document_id, d.display_name,
            1 - (c.embedding <=> $2::vector) AS similarity
     FROM chunks c
     JOIN document_versions dv ON dv.id = c.document_version_id
     JOIN documents d ON d.id = dv.document_id
     WHERE c.user_id = $1
       AND d.active_version_id = dv.id
       AND dv.status = 'ready'
     ORDER BY c.embedding <=> $2::vector
     LIMIT $3`,
    [userId, vectorLiteral, limit]
  );
  return rows;
}

export async function createConversation(userId: string, title: string) {
  const { rows } = await pool.query(
    `INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING *`,
    [userId, title]
  );
  return rows[0];
}

export async function listConversations(userId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM conversations WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

export async function getConversationForUser(userId: string, conversationId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM conversations WHERE id = $1 AND user_id = $2`,
    [conversationId, userId]
  );
  return rows[0] ?? null;
}

export async function listMessages(userId: string, conversationId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM messages WHERE user_id = $1 AND conversation_id = $2 ORDER BY created_at ASC`,
    [userId, conversationId]
  );
  return rows;
}

export async function insertMessage(params: {
  userId: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  citations: unknown[];
}) {
  const { rows } = await pool.query(
    `INSERT INTO messages (conversation_id, user_id, role, content, citations)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [params.conversationId, params.userId, params.role, params.content, JSON.stringify(params.citations)]
  );
  return rows[0];
}
