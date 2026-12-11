import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import { v4 as uuidv4 } from "uuid";
import { AuthedRequest, requireAuth } from "../middleware/requireAuth";
import {
  createDocument,
  createDocumentVersion,
  getActiveFileForUser,
  getDocumentForUser,
  getLatestVersionNumber,
  hardDeleteDocument,
  listDocuments,
} from "../db/queries";
import { ingestVersion } from "../services/ingest";

const router = Router();
router.use(requireAuth);

const UPLOAD_ROOT = process.env.UPLOAD_DIR || path.join(__dirname, "..", "..", "uploads");

// Each user gets their own on-disk subdirectory, named by their UUID rather
// than anything guessable, and every read of a stored file goes through an
// authenticated route scoped to req.userId — there is no static file server
// exposing /uploads.
const storage = multer.diskStorage({
  destination: async (req: AuthedRequest, _file, cb) => {
    const dir = path.join(UPLOAD_ROOT, req.userId!);
    await fs.mkdir(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    cb(null, `${uuidv4()}${path.extname(file.originalname) || ".pdf"}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB — generous for a take-home, prevents disk-fill abuse
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are supported in this version."));
    }
    cb(null, true);
  },
});

router.get("/", async (req: AuthedRequest, res) => {
  const docs = await listDocuments(req.userId!);
  res.json(docs);
});

// Create a brand-new document (first version).
router.post("/", upload.single("file"), async (req: AuthedRequest, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });

  const displayName = (req.body.displayName as string) || req.file.originalname;
  const doc = await createDocument(req.userId!, displayName);
  const version = await createDocumentVersion({
    documentId: doc.id,
    userId: req.userId!,
    versionNumber: 1,
    originalFilename: req.file.originalname,
    storagePath: req.file.path,
    mimeType: req.file.mimetype,
    byteSize: req.file.size,
  });

  try {
    await ingestVersion({
      documentId: doc.id,
      userId: req.userId!,
      versionId: version.id,
      filePath: req.file.path,
    });
    const refreshed = await getDocumentForUser(req.userId!, doc.id);
    res.status(201).json(refreshed);
  } catch (err) {
    res.status(422).json({
      error: "We saved the document but couldn't process it.",
      detail: err instanceof Error ? err.message : String(err),
      document: await getDocumentForUser(req.userId!, doc.id),
    });
  }
});

// Upload a newer version of an existing document. The old version's chunks,
// vectors and file are hard-deleted as soon as the new one is ready (see
// ingestVersion) — "I can't have answers coming from the old one."
router.post("/:id/versions", upload.single("file"), async (req: AuthedRequest, res) => {
  const doc = await getDocumentForUser(req.userId!, req.params.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });

  const nextVersionNumber = (await getLatestVersionNumber(doc.id)) + 1;

  const version = await createDocumentVersion({
    documentId: doc.id,
    userId: req.userId!,
    versionNumber: nextVersionNumber,
    originalFilename: req.file.originalname,
    storagePath: req.file.path,
    mimeType: req.file.mimetype,
    byteSize: req.file.size,
  });

  try {
    await ingestVersion({
      documentId: doc.id,
      userId: req.userId!,
      versionId: version.id,
      filePath: req.file.path,
    });
    const refreshed = await getDocumentForUser(req.userId!, doc.id);
    res.status(200).json(refreshed);
  } catch (err) {
    res.status(422).json({
      error: "We saved the new version but couldn't process it. The previous version is unaffected.",
      detail: err instanceof Error ? err.message : String(err),
    });
  }
});

// Authenticated, per-user inline PDF for the evidence viewer. 404 if the file
// is gone (e.g. host with ephemeral disk) so the UI can degrade gracefully.
router.get("/:id/file", async (req: AuthedRequest, res) => {
  const file = await getActiveFileForUser(req.userId!, req.params.id);
  if (!file) return res.status(404).json({ error: "File not found" });
  try {
    await fs.access(file.storage_path);
  } catch {
    return res.status(404).json({ error: "File is no longer available" });
  }
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "inline");
  res.setHeader("Cache-Control", "private, max-age=300");
  res.sendFile(path.resolve(file.storage_path));
});

router.delete("/:id", async (req: AuthedRequest, res) => {
  const doc = await getDocumentForUser(req.userId!, req.params.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });

  const removedFiles = await hardDeleteDocument(req.userId!, req.params.id);
  await Promise.all(removedFiles.map((f) => fs.unlink(f.storage_path).catch(() => undefined)));
  res.status(204).send();
});

export default router;
