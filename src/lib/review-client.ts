import type {
  DemoRole,
  ReviewCommand,
  ReviewError,
  ReviewSuccess,
  SessionCreated,
} from '../../worker/review-types';

export type ReviewSession = Pick<SessionCreated, 'sessionId' | 'expiresAt' | 'capabilities'>;
const sessionKey = 'portfolio.review-session.v1';

export class ReviewApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly detail: ReviewError,
  ) {
    super(detail.error.message);
  }
}

export function rememberedSession(): ReviewSession | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
    if (
      !value ||
      typeof value.sessionId !== 'string' ||
      typeof value.expiresAt !== 'string' ||
      typeof value.capabilities?.author !== 'string' ||
      typeof value.capabilities?.reviewer !== 'string' ||
      !Number.isFinite(Date.parse(value.expiresAt)) ||
      Date.parse(value.expiresAt) <= Date.now()
    ) {
      sessionStorage.removeItem(sessionKey);
      return null;
    }
    return value as ReviewSession;
  } catch {
    return null;
  }
}

export function rememberSession(value: ReviewSession | null) {
  try {
    if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value));
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // The live demo still works when the browser blocks session storage.
  }
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail: ReviewError = data?.error?.message
      ? data
      : {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'The review service could not complete this request.',
          },
        };
    throw new ReviewApiError(response.status, detail);
  }
  if (!data || typeof data !== 'object')
    throw new Error('The review service returned an unreadable response.');
  return data as T;
}

export function startReview(): Promise<SessionCreated> {
  return request('/api/review/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
}

export function readReview(session: ReviewSession, role: DemoRole): Promise<ReviewSuccess> {
  return request(`/api/review/sessions/${encodeURIComponent(session.sessionId)}`, {
    headers: { Authorization: `Bearer ${session.capabilities[role]}` },
  });
}

export function commandReview(
  session: ReviewSession,
  role: DemoRole,
  command: ReviewCommand,
): Promise<ReviewSuccess> {
  return request(`/api/review/sessions/${encodeURIComponent(session.sessionId)}/commands`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.capabilities[role]}`,
    },
    body: JSON.stringify(command),
  });
}
