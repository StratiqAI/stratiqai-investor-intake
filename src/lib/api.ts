const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "";
const API_URL = `${SUPABASE_URL}/functions/v1/investor-intake-chat`;

function getAuthHeaders(): Record<string, string> {
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";
  if (!key) throw new Error("Missing VITE_SUPABASE_ANON_KEY. Set it in .env.");
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${key}`,
    apikey: key,
  };
}

export interface ChatMessage {
  role: "ai" | "user";
  content: string;
}

export interface ApiResponse {
  message: string;
  transcript_id?: string;
  status: "started" | "already_started" | "in_progress" | "completed";
  exchange_count?: number;
  extraction?: { success: boolean; skipped?: boolean; error?: string };
}

export async function startInterview(participantId: string): Promise<ApiResponse> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ participant_id: participantId, action: "start" }),
  });
  if (!res.ok) {
    if (res.status === 404) throw new Error("Participant not found.");
    if (res.status >= 500) throw new Error("Service unavailable. Try again later.");
    throw new Error(`Request failed (${res.status})`);
  }
  return res.json();
}

export async function sendMessage(participantId: string, message: string): Promise<ApiResponse> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ participant_id: participantId, action: "message", message }),
  });
  if (!res.ok) {
    if (res.status >= 500) throw new Error("Service unavailable. Try again later.");
    throw new Error(`Request failed (${res.status})`);
  }
  return res.json();
}

export async function endInterview(
  participantId: string
): Promise<{ status: string; extraction?: { success: boolean; skipped?: boolean; error?: string } }> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ participant_id: participantId, action: "end" }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return res.json();
}
