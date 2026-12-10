"use client";

import { useRef, useState } from "react";
import type { DocumentSummary } from "@/lib/types";

const statusStyles: Record<string, string> = {
  ready: "bg-green-100 text-green-700",
  processing: "bg-amber-100 text-amber-700",
  failed: "bg-red-100 text-red-700",
};

export function DocumentRow({
  doc,
  onReplace,
  onDelete,
}: {
  doc: DocumentSummary;
  onReplace: (file: File) => void;
  onDelete: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-800">{doc.display_name}</p>
        <p className="text-xs text-slate-400">
          {doc.page_count != null ? `${doc.page_count} pages` : ""}
          {doc.version_number ? ` · v${doc.version_number}` : ""}
        </p>
        {doc.status === "failed" && doc.error_message && (
          <p className="mt-1 text-xs text-red-600">{doc.error_message}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            statusStyles[doc.status ?? "processing"]
          }`}
        >
          {doc.status ?? "processing"}
        </span>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onReplace(file);
            e.target.value = "";
          }}
        />
        <button
          onClick={() => inputRef.current?.click()}
          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
          title="Upload a newer version — the old version is deleted as soon as the new one is processed"
        >
          Replace
        </button>
        {confirmingDelete ? (
          <div className="flex items-center gap-1">
            <button
              onClick={async () => {
                setDeleting(true);
                await onDelete();
              }}
              disabled={deleting}
              className="rounded-md bg-red-600 px-2.5 py-1 text-xs text-white hover:bg-red-700 disabled:opacity-50"
            >
              {deleting ? "Deleting…" : "Confirm"}
            </button>
            <button
              onClick={() => setConfirmingDelete(false)}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-600"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmingDelete(true)}
            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-red-50 hover:text-red-700"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}
