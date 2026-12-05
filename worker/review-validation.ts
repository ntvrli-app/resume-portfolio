import {
  changeReasons,
  reviewEvidence,
  type ReviewCommand,
  type ReviewError,
  type ReviewErrorCode,
} from './review-types';

export const MAX_BODY_BYTES = 2048;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const CAPABILITY = /^[0-9a-f]{64}$/;
export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: ReviewErrorCode,
    message: string,
    readonly currentRevision?: number,
  ) {
    super(message);
  }
  body(): ReviewError {
    return {
      error: { code: this.code, message: this.message },
      ...(this.currentRevision === undefined ? {} : { currentRevision: this.currentRevision }),
    };
  }
}
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).length === keys.length &&
  Object.keys(value).every((key) => keys.includes(key));
export function validateCommand(value: unknown): ReviewCommand {
  const invalid = () =>
    new ApiFailure(
      400,
      'BAD_REQUEST',
      'Use a supported command with its exact fields and a valid command ID.',
    );
  if (
    !object(value) ||
    typeof value.commandId !== 'string' ||
    !UUID.test(value.commandId) ||
    !Number.isSafeInteger(value.expectedRevision) ||
    Number(value.expectedRevision) < 0 ||
    Number(value.expectedRevision) > 40
  )
    throw invalid();
  const base = ['commandId', 'expectedRevision', 'action'];
  if (value.action === 'edit') {
    if (
      !exact(value, [...base, 'evidenceIds']) ||
      !Array.isArray(value.evidenceIds) ||
      value.evidenceIds.length > reviewEvidence.length ||
      new Set(value.evidenceIds).size !== value.evidenceIds.length ||
      !value.evidenceIds.every((id) => reviewEvidence.some((entry) => entry.id === id))
    )
      throw invalid();
    return {
      commandId: value.commandId,
      expectedRevision: Number(value.expectedRevision),
      action: 'edit',
      evidenceIds: reviewEvidence
        .filter((entry) => (value.evidenceIds as unknown[]).includes(entry.id))
        .map((entry) => entry.id),
    };
  }
  if (value.action === 'submit' && exact(value, base))
    return {
      commandId: value.commandId,
      expectedRevision: Number(value.expectedRevision),
      action: 'submit',
    };
  if (
    (value.action === 'accept' || value.action === 'request_changes') &&
    Number.isSafeInteger(value.submissionVersion) &&
    Number(value.submissionVersion) >= 1 &&
    Number(value.submissionVersion) <= 40
  ) {
    if (value.action === 'accept' && exact(value, [...base, 'submissionVersion']))
      return {
        commandId: value.commandId,
        expectedRevision: Number(value.expectedRevision),
        action: 'accept',
        submissionVersion: Number(value.submissionVersion),
      };
    if (
      value.action === 'request_changes' &&
      exact(value, [...base, 'submissionVersion', 'reason']) &&
      typeof value.reason === 'string' &&
      Object.hasOwn(changeReasons, value.reason)
    )
      return {
        commandId: value.commandId,
        expectedRevision: Number(value.expectedRevision),
        action: 'request_changes',
        submissionVersion: Number(value.submissionVersion),
        reason: value.reason as keyof typeof changeReasons,
      };
  }
  throw invalid();
}
export async function readJson(request: Request): Promise<unknown> {
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  )
    throw new ApiFailure(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send application/json.');
  const length = request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES))
    throw new ApiFailure(
      413,
      'BODY_TOO_LARGE',
      `Request bodies are limited to ${MAX_BODY_BYTES} bytes.`,
    );
  if (!request.body) throw new ApiFailure(400, 'BAD_REQUEST', 'A JSON body is required.');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new ApiFailure(
          413,
          'BODY_TOO_LARGE',
          `Request bodies are limited to ${MAX_BODY_BYTES} bytes.`,
        );
      }
      chunks.push(value);
    }
    const combined = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    try {
      return JSON.parse(
        new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(combined),
      );
    } catch {
      throw new ApiFailure(400, 'BAD_REQUEST', 'The request body must contain valid UTF-8 JSON.');
    }
  } finally {
    reader.releaseLock();
  }
}
export function validateCreate(value: unknown): void {
  if (!object(value) || Object.keys(value).length !== 0)
    throw new ApiFailure(400, 'BAD_REQUEST', 'Create a demo with an empty JSON object.');
}
export function requireOrigin(request: Request): void {
  if (
    request.headers.get('origin') !== new URL(request.url).origin ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    throw new ApiFailure(403, 'ORIGIN_REJECTED', 'Writes must come from this portfolio origin.');
}
export function capabilityFrom(request: Request): string {
  const value = request.headers.get('authorization');
  if (!value?.startsWith('Bearer ') || !CAPABILITY.test(value.slice(7)))
    throw new ApiFailure(401, 'UNAUTHORIZED', 'A valid demo capability is required.');
  return value.slice(7);
}
export async function hashCapability(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
export function newCapability(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
