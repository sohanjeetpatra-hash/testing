"use client";

import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { RequireAuth } from "@/components/RequireAuth";
import { UploadZone } from "@/components/UploadZone";
import { DocumentRow } from "@/components/DocumentRow";
import { api, ApiError } from "@/lib/api";
import type { DocumentSummary } from "@/lib/types";

function DashboardContent() {
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const list = await api.listDocuments();
    setDocs(list);
  }

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  // Processing status never resolves on its own in the UI unless we poll —
  // ingestion runs synchronously on the backend, but a page refresh is the
  // simplest way to pick up a status that changed from another tab/device.
  useEffect(() => {
    const hasPending = docs.some((d) => d.status === "processing");
    if (!hasPending) return;
    const interval = setInterval(load, 2000);
    return () => clearInterval(interval);
  }, [docs]);

  async function handleUpload(file: File) {
    setError(null);
    setUploading(true);
    try {
      await api.uploadDocument(file);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleReplace(documentId: string, file: File) {
    setError(null);
    try {
      await api.replaceDocument(documentId, file);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Replace failed");
    }
  }

  async function handleDelete(documentId: string) {
    setError(null);
    try {
      await api.deleteDocument(documentId);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed");
    }
  }

  return (
    <div>
      <Navbar />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="mb-1 text-2xl font-semibold">Your documents</h1>
        <p className="mb-6 text-sm text-slate-500">
          Only you can see these, or anything the assistant pulls from them.
        </p>

        <UploadZone label="Upload a document" onFile={handleUpload} disabled={uploading} />
        {uploading && <p className="mt-2 text-sm text-slate-500">Processing — this can take a bit for longer PDFs…</p>}
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <div className="mt-8 space-y-2">
          {loading && <p className="text-sm text-slate-400">Loading…</p>}
          {!loading && docs.length === 0 && (
            <p className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-400">
              No documents yet. Upload one above to get started.
            </p>
          )}
          {docs.map((doc) => (
            <DocumentRow
              key={doc.id}
              doc={doc}
              onReplace={(file) => handleReplace(doc.id, file)}
              onDelete={() => handleDelete(doc.id)}
            />
          ))}
        </div>
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardContent />
    </RequireAuth>
  );
}
