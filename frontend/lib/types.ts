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
