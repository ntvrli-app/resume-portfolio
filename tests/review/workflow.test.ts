import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  ReviewCommand,
  ReviewError,
  ReviewState,
  ReviewSuccess,
  SessionCreated,
} from '../../worker/review-types';

const origin = 'https://portfolio.test';
let script: string;
let runtime: Miniflare;
let persistence: string;
const runtimes = new Set<Miniflare>();
function start(path?: string) {
  const instance = new Miniflare({
    ...convertV4MiniflareOptions({
      name: 'review-test',
      modules: true,
      script,
      compatibilityDate: '2026-12-01',
      durableObjects: { REVIEW_SESSIONS: { className: 'ReviewSession', useSQLite: true } },
      ...(path ? { resourcePersistencePath: path } : {}),
    }),
    unsafeInspectDurableObjects: true,
    enableDevRegistry: false,
    telemetry: { enabled: false },
  });
  runtimes.add(instance);
  return instance;
}
async function create(instance = runtime): Promise<SessionCreated> {
  const response = await instance.dispatchFetch(`${origin}/api/review/sessions`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: '{}',
  });
  expect(response.status).toBe(201);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return (await response.json()) as SessionCreated;
}
function command(
  session: SessionCreated,
  role: 'author' | 'reviewer',
  input: Omit<ReviewCommand, 'commandId'> | Record<string, unknown>,
  instance = runtime,
) {
  return instance.dispatchFetch(`${origin}/api/review/sessions/${session.sessionId}/commands`, {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.capabilities[role]}`,
    },
    body: JSON.stringify({ commandId: randomUUID(), ...input }),
  });
}
async function ok(
  session: SessionCreated,
  role: 'author' | 'reviewer',
  input: Record<string, unknown>,
  instance = runtime,
): Promise<ReviewState> {
  const response = await command(session, role, input, instance);
  const body = (await response.json()) as ReviewSuccess;
  expect(response.status, JSON.stringify(body)).toBe(200);
  return body.state;
}
async function state(session: SessionCreated, instance = runtime): Promise<ReviewState> {
  const response = await instance.dispatchFetch(
    `${origin}/api/review/sessions/${session.sessionId}`,
    { headers: { Authorization: `Bearer ${session.capabilities.author}` } },
  );
  expect(response.status).toBe(200);
  return ((await response.json()) as ReviewSuccess).state;
}
interface TestStub {
  expireForTest(): Promise<void>;
  markExpiredForTest(): Promise<void>;
  expireGateForTest(): Promise<void>;
  alarmTimeForTest(): Promise<number | null>;
  invokeAlarmForTest(): Promise<void>;
}
async function stub(name: string, instance = runtime): Promise<TestStub> {
  const bindings = await instance.getBindings<{
    REVIEW_SESSIONS: { getByName(name: string): TestStub };
  }>();
  return bindings.REVIEW_SESSIONS.getByName(name);
}

beforeAll(async () => {
  // These diagnostic RPCs exist ONLY in this test bundle, never the deployed Worker.
  const result = await build({
    stdin: {
      contents: `import handler, { ReviewSession as Base } from ${JSON.stringify(resolve('worker/index.ts'))};
    export default handler;
    export class ReviewSession extends Base {
      async expireForTest() { this.ctx.storage.sql.exec('UPDATE session SET expires_at = 0'); await this.alarm(); }
      async markExpiredForTest() { this.ctx.storage.sql.exec('UPDATE session SET expires_at = 0'); }
      async expireGateForTest() { this.ctx.storage.sql.exec('UPDATE allocation SET expires_at = 0'); await this.alarm(); }
      async alarmTimeForTest() { return this.ctx.storage.getAlarm(); }
      async invokeAlarmForTest() { await this.alarm(); }
    }`,
      resolveDir: process.cwd(),
      sourcefile: 'review-test-entry.ts',
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    external: ['cloudflare:workers'],
  });
  script = result.outputFiles[0]!.text;
  persistence = await mkdtemp(join(tmpdir(), 'review-sqlite-'));
  runtime = start();
}, 30_000);
afterAll(async () => {
  await Promise.all([...runtimes].map((instance) => instance.dispose()));
  await rm(persistence, { recursive: true, force: true });
}, 30_000);

describe('review workflow against real Worker and SQLite Durable Objects', () => {
  test('freezes submissions, requests changes, resubmits, accepts, and keeps append-only decisions', async () => {
    const session = await create();
    expect(session.state).toMatchObject({
      revision: 0,
      status: 'draft',
      draft: { evidenceIds: ['keyboard'] },
    });
    const submitted = await ok(session, 'author', { action: 'submit', expectedRevision: 0 });
    expect(submitted.status).toBe('in_review');
    expect(submitted.submissions[0]).toMatchObject({ version: 1, evidenceIds: ['keyboard'] });
    const changed = await ok(session, 'reviewer', {
      action: 'request_changes',
      expectedRevision: 1,
      submissionVersion: 1,
      reason: 'missing_evidence',
    });
    expect(changed.status).toBe('changes_requested');
    const edited = await ok(session, 'author', {
      action: 'edit',
      expectedRevision: 2,
      evidenceIds: ['keyboard', 'contrast', 'screen-reader'],
    });
    expect(edited.submissions[0]).toEqual(submitted.submissions[0]);
    await ok(session, 'author', { action: 'submit', expectedRevision: 3 });
    const accepted = await ok(session, 'reviewer', {
      action: 'accept',
      expectedRevision: 4,
      submissionVersion: 2,
    });
    expect(accepted.status).toBe('accepted');
    expect(accepted.submissions).toHaveLength(2);
    expect(accepted.submissions[0]).toEqual(submitted.submissions[0]);
    expect(accepted.history.map((event) => event.action)).toEqual([
      'created',
      'submit',
      'request_changes',
      'edit',
      'submit',
      'accept',
    ]);
    expect(accepted.history.map((event) => event.revision)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(accepted.history.slice(0, 2)).toEqual(submitted.history);
    expect(
      (
        await command(session, 'author', {
          action: 'edit',
          expectedRevision: 5,
          evidenceIds: ['keyboard'],
        })
      ).status,
    ).toBe(409);
    expect(await state(session)).toEqual(accepted);
  });

  test('enforces role capabilities and isolates sessions without exposing token hashes', async () => {
    const a = await create();
    const b = await create();
    expect(a.sessionId).not.toBe(b.sessionId);
    expect(a.capabilities.author).not.toBe(a.capabilities.reviewer);
    const denied = await command(a, 'reviewer', { action: 'submit', expectedRevision: 0 });
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as ReviewError).error.code).toBe('FORBIDDEN');
    const crossed = await runtime.dispatchFetch(`${origin}/api/review/sessions/${a.sessionId}`, {
      headers: { Authorization: `Bearer ${b.capabilities.author}` },
    });
    expect(crossed.status).toBe(401);
    await ok(a, 'author', { action: 'submit', expectedRevision: 0 });
    expect((await state(b)).revision).toBe(0);
    const publicState = JSON.stringify(await state(a));
    expect(publicState).not.toContain(a.capabilities.author);
    expect(publicState).not.toContain('author_hash');
  });

  test('concurrent commands cannot both consume the same revision', async () => {
    const session = await create();
    const replies = await Promise.all([
      command(session, 'author', {
        action: 'edit',
        expectedRevision: 0,
        evidenceIds: ['keyboard', 'contrast'],
      }),
      command(session, 'author', {
        action: 'edit',
        expectedRevision: 0,
        evidenceIds: ['keyboard', 'screen-reader'],
      }),
    ]);
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    const current = await state(session);
    expect(current.revision).toBe(1);
    expect(current.history).toHaveLength(2);
  });

  test('retries replay original results without repeating mutations and reject reused IDs', async () => {
    const session = await create();
    const input = { commandId: randomUUID(), action: 'submit', expectedRevision: 0 };
    const first = (await (await command(session, 'author', input)).json()) as ReviewSuccess;
    const duplicate = (await (await command(session, 'author', input)).json()) as ReviewSuccess;
    expect(duplicate.replayed).toBe(true);
    expect(duplicate.state).toEqual(first.state);
    await ok(session, 'reviewer', {
      action: 'request_changes',
      expectedRevision: 1,
      submissionVersion: 1,
      reason: 'missing_evidence',
    });
    const lateRetry = (await (await command(session, 'author', input)).json()) as ReviewSuccess;
    expect(lateRetry.state.revision).toBe(1);
    expect((await state(session)).revision).toBe(2);
    const conflict = await command(session, 'author', { ...input, expectedRevision: 2 });
    expect(conflict.status).toBe(409);
    expect(((await conflict.json()) as ReviewError).error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect((await state(session)).history).toHaveLength(3);
  });

  test('concurrent retries create only one submission and one decision event', async () => {
    const session = await create();
    const input = { commandId: randomUUID(), action: 'submit', expectedRevision: 0 };
    const responses = await Promise.all([
      command(session, 'author', input),
      command(session, 'author', input),
    ]);
    const replies = await Promise.all(
      responses.map((response) => response.json() as Promise<ReviewSuccess>),
    );
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(replies.map((reply) => reply.replayed).sort()).toEqual([false, true]);
    expect((await state(session)).submissions).toHaveLength(1);
    expect((await state(session)).history).toHaveLength(2);
  });

  test('persists failed command responses and requires new IDs after refreshing stale state', async () => {
    const session = await create();
    const stale = { commandId: randomUUID(), action: 'submit', expectedRevision: 1 };
    const initialError = (await (await command(session, 'author', stale)).json()) as ReviewError;
    expect(initialError).toMatchObject({ error: { code: 'STALE_REVISION' }, currentRevision: 0 });
    await ok(session, 'author', {
      action: 'edit',
      expectedRevision: 0,
      evidenceIds: ['keyboard', 'contrast'],
    });
    const retryError = (await (await command(session, 'author', stale)).json()) as ReviewError;
    expect(retryError).toMatchObject({ ...initialError, replayed: true });
    expect((await state(session)).status).toBe('draft');
    expect(
      (await command(session, 'author', { action: 'submit', expectedRevision: 1 })).status,
    ).toBe(200);
  });

  test('rejects incomplete acceptance, wrong submission versions, and edits during review', async () => {
    const session = await create();
    await ok(session, 'author', { action: 'submit', expectedRevision: 0 });
    const incomplete = await command(session, 'reviewer', {
      action: 'accept',
      expectedRevision: 1,
      submissionVersion: 1,
    });
    expect(incomplete.status).toBe(422);
    expect(((await incomplete.json()) as ReviewError).error.code).toBe('INCOMPLETE_EVIDENCE');
    expect(
      (await command(session, 'author', { action: 'edit', expectedRevision: 1, evidenceIds: [] }))
        .status,
    ).toBe(409);
    const wrong = await command(session, 'reviewer', {
      action: 'request_changes',
      expectedRevision: 1,
      submissionVersion: 2,
      reason: 'missing_evidence',
    });
    expect(wrong.status).toBe(409);
    expect(((await wrong.json()) as ReviewError).error.code).toBe('STALE_SUBMISSION');
    expect((await state(session)).revision).toBe(1);
  });

  test('rejects cross-origin, oversized, malformed, unexpected and unauthenticated input', async () => {
    const session = await create();
    const endpoint = `${origin}/api/review/sessions/${session.sessionId}/commands`;
    const headers = {
      Origin: origin,
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.capabilities.author}`,
    };
    const body = JSON.stringify({ commandId: randomUUID(), action: 'submit', expectedRevision: 0 });
    for (const badOrigin of ['https://attacker.test', 'null', '']) {
      expect(
        (
          await runtime.dispatchFetch(endpoint, {
            method: 'POST',
            headers: { ...headers, Origin: badOrigin },
            body,
          })
        ).status,
      ).toBe(403);
    }
    expect(
      (
        await runtime.dispatchFetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({ large: 'x'.repeat(3000) }),
        })
      ).status,
    ).toBe(413);
    expect(
      (await runtime.dispatchFetch(endpoint, { method: 'POST', headers, body: '{broken' })).status,
    ).toBe(400);
    expect(
      (
        await runtime.dispatchFetch(endpoint, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'text/plain' },
          body,
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await command(session, 'author', {
          action: 'edit',
          expectedRevision: 0,
          evidenceIds: ['keyboard', 'keyboard'],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await command(session, 'author', {
          action: 'edit',
          expectedRevision: 0,
          evidenceIds: ['personal-document'],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await command(session, 'author', {
          action: 'submit',
          expectedRevision: 0,
          role: 'reviewer',
        })
      ).status,
    ).toBe(400);
    expect(
      (await runtime.dispatchFetch(`${origin}/api/review/sessions/${session.sessionId}`)).status,
    ).toBe(401);
    expect((await state(session)).revision).toBe(0);
  });

  test('does not create SQL tables for guessed session identifiers', async () => {
    const guessed = randomUUID();
    const response = await runtime.dispatchFetch(`${origin}/api/review/sessions/${guessed}`, {
      headers: { Authorization: `Bearer ${'a'.repeat(64)}` },
    });
    expect(response.status).toBe(404);
    const storage = await runtime.unsafeGetDurableObjectStorage('review-test', 'ReviewSession', {
      name: guessed,
    });
    expect(
      await storage.exec(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('session','commands','events','submissions')",
      ),
    ).toEqual([]);
  });

  test('restores SQLite state and idempotency receipts after runtime restart', async () => {
    let persistent = start(persistence);
    const session = await create(persistent);
    const input = { commandId: randomUUID(), action: 'submit', expectedRevision: 0 };
    const submitted = await ok(session, 'author', input, persistent);
    await persistent.dispose();
    runtimes.delete(persistent);
    persistent = start(persistence);
    expect(await state(session, persistent)).toEqual(submitted);
    const retry = (await (
      await command(session, 'author', input, persistent)
    ).json()) as ReviewSuccess;
    expect(retry.replayed).toBe(true);
    expect(retry.state).toEqual(submitted);
    const storage = await persistent.unsafeGetDurableObjectStorage('review-test', 'ReviewSession', {
      name: session.sessionId,
    });
    expect(await storage.exec('SELECT COUNT(*) AS count FROM submissions')).toEqual([{ count: 1 }]);
    expect(await storage.exec('SELECT COUNT(*) AS count FROM events')).toEqual([{ count: 2 }]);
  }, 30_000);

  test('schedules expiry, preserves early alarm state, and removes expired SQL data', async () => {
    const session = await create();
    const object = await stub(session.sessionId);
    expect(await object.alarmTimeForTest()).toBe(Date.parse(session.expiresAt));
    await object.invokeAlarmForTest();
    expect((await state(session)).revision).toBe(0);
    await object.expireForTest();
    const response = await runtime.dispatchFetch(
      `${origin}/api/review/sessions/${session.sessionId}`,
      { headers: { Authorization: `Bearer ${session.capabilities.author}` } },
    );
    expect(response.status).toBe(404);
    const storage = await runtime.unsafeGetDurableObjectStorage('review-test', 'ReviewSession', {
      name: session.sessionId,
    });
    expect(
      await storage.exec(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('session','commands','events','submissions')",
      ),
    ).toEqual([]);
  });

  test('rejects reads and commands after expiry even before the cleanup alarm fires', async () => {
    const session = await create();
    await (await stub(session.sessionId)).markExpiredForTest();
    const response = await runtime.dispatchFetch(
      `${origin}/api/review/sessions/${session.sessionId}`,
      { headers: { Authorization: `Bearer ${session.capabilities.author}` } },
    );
    expect(response.status).toBe(410);
    expect(((await response.json()) as ReviewError).error.code).toBe('SESSION_EXPIRED');
    expect(
      (await command(session, 'author', { action: 'submit', expectedRevision: 0 })).status,
    ).toBe(410);
    await (await stub(session.sessionId)).invokeAlarmForTest();
  });

  test('bounds command receipts without changing the last valid state', async () => {
    const session = await create();
    for (let expectedRevision = 0; expectedRevision < 40; expectedRevision++) {
      await ok(session, 'author', { action: 'edit', expectedRevision, evidenceIds: ['keyboard'] });
    }
    const response = await command(session, 'author', { action: 'submit', expectedRevision: 40 });
    expect(response.status).toBe(429);
    expect(((await response.json()) as ReviewError).error.code).toBe('SESSION_LIMIT');
    expect((await state(session)).revision).toBe(40);
  });

  test('enforces the shared hourly allocation budget before creating more sessions', async () => {
    const limited = start();
    const storage = await limited.unsafeGetDurableObjectStorage('review-test', 'ReviewSession', {
      name: 'allocation-gate',
    });
    await create(limited);
    // Seed the global budget near its bound; actual allocation path remains the HTTP Worker.
    await storage.exec('UPDATE allocation SET count = 59');
    await create(limited);
    const denied = await limited.dispatchFetch(`${origin}/api/review/sessions`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(denied.status).toBe(429);
    expect(((await denied.json()) as ReviewError).error.code).toBe('RATE_LIMITED');
    expect(Number(denied.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await storage.exec('SELECT count FROM allocation')).toEqual([{ count: 60 }]);
    await (await stub('allocation-gate', limited)).expireGateForTest();
    expect(
      await storage.exec(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'allocation'",
      ),
    ).toEqual([]);
    await create(limited);
    expect(await storage.exec('SELECT count FROM allocation')).toEqual([{ count: 1 }]);
  });
});
