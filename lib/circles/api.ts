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
