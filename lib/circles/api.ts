import { request } from "@/lib/api/scrolls";
import type { AuthSession, ScrollsCircle } from "@/lib/types/scrolls";

export type CircleCursor = { createdAt: string; id: string };
export type CircleThreadPage = { circle: ScrollsCircle; next: CircleCursor | null };

export class CircleWebError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function circleRequest<T>(session: AuthSession, params: URLSearchParams, init: RequestInit): Promise<T> {
  params.set("account_id", session.user.id);
  try {
    return await request<T>("/circles-web?" + params.toString(), { cache: "no-store", ...init }, session.token);
  } catch (error) {
    if (error instanceof Error && "status" in error && typeof error.status === "number") {
      throw new CircleWebError(error.message, error.status);
    }
    throw error;
  }
}

export async function fetchCircleInbox(session: AuthSession, signal: AbortSignal) {
  return (await circleRequest<{ circles: ScrollsCircle[] }>(session, new URLSearchParams(), { signal })).circles;
}

export function fetchCircleThread(session: AuthSession, circleID: string, signal?: AbortSignal, before?: CircleCursor) {
  const params = new URLSearchParams({ circle_id: circleID });
  if (before) {
    params.set("before_at", before.createdAt);
    params.set("before_id", before.id);
  }
  return circleRequest<CircleThreadPage>(session, params, { signal });
}

export function sendCircleText(session: AuthSession, circleID: string, id: string, text: string, signal: AbortSignal) {
  return circleRequest<{ id: string; createdAt: string }>(session, new URLSearchParams({ circle_id: circleID }), {
    method: "POST",
    body: JSON.stringify({ id, text }),
    signal,
  });
}

export function startCircleConversation(session: AuthSession, recipientID: string, id: string, text: string, signal: AbortSignal) {
  return circleRequest<{ circleID: string; requestState: "incoming" | "outgoing" | null }>(
    session, new URLSearchParams({ action: "start" }),
    { method: "POST", body: JSON.stringify({ recipientID, id, text }), signal }
  );
}

export function respondToCircleRequest(session: AuthSession, circleID: string, action: "accept" | "decline", signal: AbortSignal) {
  return circleRequest<{ ok: boolean }>(session, new URLSearchParams({ circle_id: circleID, action: "respond" }), {
    method: "POST", body: JSON.stringify({ action }), signal,
  });
}

export async function listCircleTyping(session: AuthSession, circleID: string, signal: AbortSignal) {
  const params = new URLSearchParams({ circle_id: circleID, user_id: session.user.id });
  const result = await request<{ items: { id: string }[] }>(`/circles/typing?${params}`, { cache: "no-store", signal }, session.token);
  return result.items.map(({ id }) => id);
}

export function setCircleTyping(session: AuthSession, circleID: string, typing: boolean, signal?: AbortSignal) {
  return request<{ ok: boolean }>("/circles/typing", {
    method: "POST", body: JSON.stringify({ circle_id: circleID, user_id: session.user.id, is_typing: typing }), signal,
  }, session.token);
}

export function markCircleRead(session: AuthSession, circleID: string, messageID: string, signal: AbortSignal) {
  return request<{ ok: boolean }>("/circles/read", {
    method: "POST", body: JSON.stringify({ circle_id: circleID, message_id: messageID, user_id: session.user.id }), signal,
  }, session.token);
}
