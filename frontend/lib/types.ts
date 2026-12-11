export interface User {
  id: string;
  email: string;
}

export interface DocumentSummary {
  id: string;
  display_name: string;
  created_at: string;
  updated_at: string;
  active_version_id: string | null;
  version_number: number | null;
  original_filename: string | null;
  page_count: number | null;
  status: "processing" | "ready" | "failed" | null;
  error_message: string | null;
  version_created_at: string | null;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
}

export interface Citation {
  index: number;
  documentId: string;
  documentName: string;
  pageNumber: number | null;
  excerpt: string;
  similarity: number;
}

export interface ChatMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}

export type UploadPhase = "uploading" | "processing" | "ready" | "failed";

export interface UploadItem {
  id: string;
  name: string;
  size: number;
  phase: UploadPhase;
  progress: number; // 0..1, real bytes sent
  error?: string;
  file: File;
  replaceDocumentId?: string;
}

/** What the evidence panel is showing: a retrieved passage or just a document. */
export interface EvidenceTarget {
  documentId: string;
  documentName: string;
  page: number | null;
  /** Retrieved passage text (only set when opened from a real citation). */
  excerpt?: string;
  index?: number;
  similarity?: number;
  /** All citations of the message it came from, for prev/next navigation. */
  siblings?: Citation[];
}
