// All requests go to our own Next.js origin at /api/*, which next.config.mjs
// rewrites to the Express backend — see that file for why.

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.error || message;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  signup: (email: string, password: string) =>
    request<{ id: string; email: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  login: (email: string, password: string) =>
    request<{ id: string; email: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<{ id: string; email: string }>("/auth/me"),

  listDocuments: () => request<import("./types").DocumentSummary[]>("/documents"),
  fileUrl: (documentId: string) => `/api/documents/${documentId}/file`,
  uploadDocument: (file: File, displayName?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (displayName) form.append("displayName", displayName);
    return request<import("./types").DocumentSummary>("/documents", {
      method: "POST",
      body: form,
    });
  },
  replaceDocument: (documentId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<import("./types").DocumentSummary>(`/documents/${documentId}/versions`, {
      method: "POST",
      body: form,
    });
  },
  deleteDocument: (documentId: string) =>
    request<void>(`/documents/${documentId}`, { method: "DELETE" }),

  listConversations: () => request<import("./types").Conversation[]>("/chat/conversations"),
  createConversation: (title?: string) =>
    request<import("./types").Conversation>("/chat/conversations", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  listMessages: (conversationId: string) =>
    request<any[]>(`/chat/conversations/${conversationId}/messages`),
  ask: (conversationId: string, question: string) =>
    request<{ message: { id: string; role: "assistant"; content: string; citations: import("./types").Citation[] } }>(
      "/chat/ask",
      { method: "POST", body: JSON.stringify({ conversationId, question }) }
    ),
};

/**
 * Upload with real byte-level progress (fetch cannot report upload progress).
 * `onProgress` reports only what the browser actually sent; once all bytes are
 * sent the server is parsing/embedding synchronously and reports no sub-stages,
 * so the caller must show a single indeterminate "Processing" state.
 */
export function uploadWithProgress(
  url: string,
  file: File,
  onProgress: (fraction: number, sentAll: boolean) => void,
  signal?: AbortSignal
): Promise<import("./types").DocumentSummary> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total, e.loaded >= e.total);
    xhr.upload.onload = () => onProgress(1, true);
    xhr.onerror = () => reject(new ApiError("Network error while uploading", 0));
    xhr.onabort = () => reject(new ApiError("Upload cancelled", 0));
    xhr.onload = () => {
      let body: any = null;
      try { body = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) return resolve(body);
      reject(new ApiError(body?.detail || body?.error || `Upload failed (${xhr.status})`, xhr.status));
    };
    signal?.addEventListener("abort", () => xhr.abort());
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}
