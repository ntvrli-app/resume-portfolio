import { DurableObject } from 'cloudflare:workers';
import { ApiFailure } from './review-validation';
import {
  changeReasons,
  REVIEW_COMMAND_LIMIT,
  REVIEW_SESSION_TTL_MS,
  reviewEvidence,
  type DemoRole,
  type ReviewCommand,
  type ReviewError,
  type ReviewEvent,
  type ReviewState,
  type ReviewSuccess,
  type Submission,
} from './review-types';

export interface Env {
  REVIEW_SESSIONS: DurableObjectNamespace<ReviewSession>;
  ASSETS: Fetcher;
}
type SessionRow = {
  id: string;
  expires_at: number;
  author_hash: string;
  reviewer_hash: string;
  state_json: string;
};
type StoredReply = { fingerprint: string; status: number; body_json: string };
export interface SessionReply {
  status: number;
  body: ReviewSuccess | ReviewError;
}

/** One isolated SQLite database per randomly allocated synthetic session. */
export class ReviewSession extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  private createSessionSchema(): void {
    this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS session (
          singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
          id TEXT NOT NULL, expires_at INTEGER NOT NULL,
          author_hash TEXT NOT NULL, reviewer_hash TEXT NOT NULL, state_json TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS submissions (version INTEGER PRIMARY KEY, snapshot_json TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS events (sequence INTEGER PRIMARY KEY, event_json TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS commands (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, status INTEGER NOT NULL, body_json TEXT NOT NULL);
      `);
  }

  async initialize(id: string, authorHash: string, reviewerHash: string): Promise<ReviewState> {
    // No externally routed endpoint can initialize an existing object.
    const expiresAt = Date.now() + REVIEW_SESSION_TTL_MS;
    await this.ctx.storage.setAlarm(expiresAt);
    const state = this.ctx.storage.transactionSync(() => {
      this.createSessionSchema();
      if (this.row()) throw new Error('Session already initialized');
      const now = new Date().toISOString();
      const initial: ReviewState = {
        sessionId: id,
        expiresAt: new Date(expiresAt).toISOString(),
        revision: 0,
        status: 'draft',
        draft: { evidenceIds: ['keyboard'] },
        activeSubmissionVersion: null,
        changeReason: null,
        submissions: [],
        history: [],
      };
      const event: ReviewEvent = {
        sequence: 1,
        revision: 0,
        action: 'created',
        role: 'system',
        at: now,
        message: 'Synthetic release review created. Producer and reviewer are demo capabilities.',
        submissionVersion: null,
      };
      this.ctx.storage.sql.exec(
        'INSERT INTO session VALUES (1, ?, ?, ?, ?, ?)',
        id,
        expiresAt,
        authorHash,
        reviewerHash,
        JSON.stringify(initial),
      );
      this.ctx.storage.sql.exec('INSERT INTO events VALUES (?, ?)', 1, JSON.stringify(event));
      return this.state(initial);
    });
    // Reads also reject expired sessions if an alarm is delayed.
    return state;
  }

  /** Internal-only allocation gate; its object name is never accepted by the HTTP session routes. */
  async allocateSession(): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
    const hour = 60 * 60 * 1000;
    const now = Date.now();
    const windowStart = Math.floor(now / hour) * hour;
    const expiresAt = windowStart + hour;
    await this.ctx.storage.setAlarm(expiresAt);
    return this.ctx.storage.transactionSync(() => {
      this.ctx.storage.sql.exec(
        'CREATE TABLE IF NOT EXISTS allocation (singleton INTEGER PRIMARY KEY CHECK(singleton = 1), window_start INTEGER NOT NULL, count INTEGER NOT NULL, expires_at INTEGER NOT NULL)',
      );
      const existing = this.ctx.storage.sql
        .exec<{ window_start: number; count: number }>(
          'SELECT window_start, count FROM allocation WHERE singleton = 1',
        )
        .toArray()[0];
      const count = existing?.window_start === windowStart ? existing.count : 0;
      const allowed = count < 60;
      if (allowed)
        this.ctx.storage.sql.exec(
          'INSERT INTO allocation VALUES(1, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET window_start = excluded.window_start, count = excluded.count, expires_at = excluded.expires_at',
          windowStart,
          count + 1,
          expiresAt,
        );
      return { allowed, retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - now) / 1000)) };
    });
  }

  getState(capabilityHash: string): SessionReply {
    try {
      const row = this.authorize(capabilityHash).row;
      return {
        status: 200,
        body: { state: this.state(JSON.parse(row.state_json) as ReviewState), replayed: false },
      };
    } catch (error) {
      return this.failure(error);
    }
  }

  execute(capabilityHash: string, command: ReviewCommand): SessionReply {
    try {
      const { row, role } = this.authorize(capabilityHash);
      // Everything after authorization is synchronous: no request can interleave these reads/writes.
      return this.ctx.storage.transactionSync(() => {
        const fingerprint = JSON.stringify({ role, command });
        const existing = this.ctx.storage.sql
          .exec<StoredReply>(
            'SELECT fingerprint, status, body_json FROM commands WHERE id = ?',
            command.commandId,
          )
          .toArray()[0];
        if (existing) {
          if (existing.fingerprint !== fingerprint)
            return this.failure(
              new ApiFailure(
                409,
                'IDEMPOTENCY_CONFLICT',
                'This command ID was already used for different input. Use a new ID.',
              ),
            );
          return {
            status: existing.status,
            body: { ...JSON.parse(existing.body_json), replayed: true },
          };
        }
        const count = this.ctx.storage.sql
          .exec<{ count: number }>('SELECT COUNT(*) AS count FROM commands')
          .one().count;
        if (count >= REVIEW_COMMAND_LIMIT)
          return this.failure(
            new ApiFailure(
              429,
              'SESSION_LIMIT',
              'This demo has reached its 40-command limit. Start a new session.',
            ),
          );
        const current = JSON.parse(row.state_json) as ReviewState;
        let reply: SessionReply;
        try {
          const next = this.transition(current, role, command);
          this.ctx.storage.sql.exec(
            'UPDATE session SET state_json = ? WHERE singleton = 1',
            JSON.stringify(next),
          );
          reply = { status: 200, body: { state: this.state(next), replayed: false } };
        } catch (error) {
          if (!(error instanceof ApiFailure)) throw error;
          reply = this.failure(error);
        }
        // Authenticated, valid commands remember successes AND domain failures, atomically.
        this.ctx.storage.sql.exec(
          'INSERT INTO commands VALUES (?, ?, ?, ?)',
          command.commandId,
          fingerprint,
          reply.status,
          JSON.stringify(reply.body),
        );
        return reply;
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  async alarm(): Promise<void> {
    const row = this.row();
    const gate = this.tableExists('allocation')
      ? this.ctx.storage.sql
          .exec<{ expires_at: number }>('SELECT expires_at FROM allocation WHERE singleton = 1')
          .toArray()[0]
      : undefined;
    const expiresAt = row?.expires_at ?? gate?.expires_at;
    if (expiresAt && expiresAt > Date.now()) {
      await this.ctx.storage.setAlarm(expiresAt);
      return;
    }
    // deleteAll also removes the schema. Expired identifiers are never reinitialized by HTTP routing.
    await this.ctx.storage.deleteAll();
  }

  private tableExists(name: string): boolean {
    return (
      this.ctx.storage.sql
        .exec<{ name: string }>(
          'SELECT name FROM sqlite_master WHERE type = ? AND name = ?',
          'table',
          name,
        )
        .toArray().length > 0
    );
  }
  private row(): SessionRow | undefined {
    if (!this.tableExists('session')) return undefined;
    return this.ctx.storage.sql
      .exec<SessionRow>(
        'SELECT id, expires_at, author_hash, reviewer_hash, state_json FROM session WHERE singleton = 1',
      )
      .toArray()[0];
  }
  private authorize(hash: string): { row: SessionRow; role: DemoRole } {
    const row = this.row();
    if (!row)
      throw new ApiFailure(
        404,
        'NOT_FOUND',
        'This demo session is unavailable. Start a new session.',
      );
    const role =
      hash === row.author_hash ? 'author' : hash === row.reviewer_hash ? 'reviewer' : null;
    if (!role)
      throw new ApiFailure(
        401,
        'UNAUTHORIZED',
        'The capability does not belong to this demo session.',
      );
    if (row.expires_at <= Date.now())
      throw new ApiFailure(
        410,
        'SESSION_EXPIRED',
        'This demo session has expired. Start a new session.',
      );
    return { row, role };
  }
  private state(base: ReviewState): ReviewState {
    return {
      ...base,
      submissions: this.ctx.storage.sql
        .exec<{ snapshot_json: string }>('SELECT snapshot_json FROM submissions ORDER BY version')
        .toArray()
        .map((entry) => JSON.parse(entry.snapshot_json) as Submission),
      history: this.ctx.storage.sql
        .exec<{ event_json: string }>('SELECT event_json FROM events ORDER BY sequence')
        .toArray()
        .map((entry) => JSON.parse(entry.event_json) as ReviewEvent),
    };
  }
  private transition(current: ReviewState, role: DemoRole, command: ReviewCommand): ReviewState {
    const requiredRole =
      command.action === 'edit' || command.action === 'submit' ? 'author' : 'reviewer';
    if (role !== requiredRole)
      throw new ApiFailure(
        403,
        'FORBIDDEN',
        `Only the ${requiredRole === 'author' ? 'producer' : 'reviewer'} demo capability can perform this action.`,
        current.revision,
      );
    if (command.expectedRevision !== current.revision)
      throw new ApiFailure(
        409,
        'STALE_REVISION',
        'The session changed. Refresh its state before creating a new command.',
        current.revision,
      );
    const now = new Date().toISOString();
    const next: ReviewState = {
      ...current,
      draft: { evidenceIds: [...current.draft.evidenceIds] },
      revision: current.revision + 1,
    };
    let message: string;
    if (command.action === 'edit' || command.action === 'submit') {
      if (current.status !== 'draft' && current.status !== 'changes_requested')
        throw new ApiFailure(
          409,
          'INVALID_TRANSITION',
          'The draft can change only before submission or after changes are requested.',
          current.revision,
        );
      if (command.action === 'edit') {
        next.draft.evidenceIds = [...command.evidenceIds];
        message = `Producer saved ${command.evidenceIds.length} synthetic evidence item${command.evidenceIds.length === 1 ? '' : 's'}.`;
      } else {
        if (!current.draft.evidenceIds.length)
          throw new ApiFailure(
            422,
            'INCOMPLETE_EVIDENCE',
            'Attach at least one synthetic evidence item before submitting.',
            current.revision,
          );
        const version = (current.activeSubmissionVersion ?? 0) + 1;
        const snapshot: Submission = {
          version,
          revision: next.revision,
          submittedAt: now,
          evidenceIds: [...current.draft.evidenceIds],
        };
        this.ctx.storage.sql.exec(
          'INSERT INTO submissions VALUES (?, ?)',
          version,
          JSON.stringify(snapshot),
        );
        next.activeSubmissionVersion = version;
        next.status = 'in_review';
        next.changeReason = null;
        message = `Producer submitted version ${version}. Its evidence snapshot is now frozen.`;
      }
    } else {
      if (current.status !== 'in_review')
        throw new ApiFailure(
          409,
          'INVALID_TRANSITION',
          'Only a submitted version awaiting review can receive a decision.',
          current.revision,
        );
      if (command.submissionVersion !== current.activeSubmissionVersion)
        throw new ApiFailure(
          409,
          'STALE_SUBMISSION',
          'This decision refers to an older submission. Review the current version.',
          current.revision,
        );
      if (command.action === 'request_changes') {
        next.status = 'changes_requested';
        next.changeReason = command.reason;
        message = `Reviewer requested changes to version ${command.submissionVersion}: ${changeReasons[command.reason]}`;
      } else {
        const snapshot = this.ctx.storage.sql
          .exec<{ snapshot_json: string }>(
            'SELECT snapshot_json FROM submissions WHERE version = ?',
            command.submissionVersion,
          )
          .one();
        const evidence = (JSON.parse(snapshot.snapshot_json) as Submission).evidenceIds;
        if (!reviewEvidence.every((entry) => evidence.includes(entry.id)))
          throw new ApiFailure(
            422,
            'INCOMPLETE_EVIDENCE',
            'Acceptance requires all three synthetic evidence items in the submitted version.',
            current.revision,
          );
        next.status = 'accepted';
        next.changeReason = null;
        message = `Reviewer accepted frozen version ${command.submissionVersion}. The review is complete.`;
      }
    }
    const event: ReviewEvent = {
      sequence: next.revision + 1,
      revision: next.revision,
      action: command.action,
      role,
      at: now,
      message,
      submissionVersion: next.activeSubmissionVersion,
    };
    this.ctx.storage.sql.exec(
      'INSERT INTO events VALUES (?, ?)',
      event.sequence,
      JSON.stringify(event),
    );
    return next;
  }
  private failure(error: unknown): SessionReply {
    if (error instanceof ApiFailure) return { status: error.status, body: error.body() };
    // Do not log request content, capabilities, session IDs or exception messages.
    console.error('review_session_internal_error');
    return {
      status: 500,
      body: {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'The demo could not finish this request. Retry the same command ID.',
        },
      },
    };
  }
}
