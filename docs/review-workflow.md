# Review Workflow Lab

An original, synthetic release-review exercise demonstrating server-enforced workflow rules. Its implementation is independent of Conduct and other private commercial projects. The browser chooses from three fixed evidence fixtures; the API accepts no names, emails, free-form notes or uploaded documents.

The producer starts with a keyboard check, submits frozen version 1, receives a review requesting missing evidence, adds the other checks, submits version 2 and receives acceptance. The same visitor can switch between **Producer** and **Reviewer**. These are deliberately issued demo capabilities, not verified people, accounts, organizational permissions or independent reviewers.

## Implementation

| Source                          | Responsibility                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------------- |
| `worker/index.ts`               | HTTP routes, same-origin writes, allocation budget, capability hashing, safe JSON responses |
| `worker/review-validation.ts`   | Strict JSON command schemas, 2 KiB streaming body bound, token and identifier formats       |
| `worker/review-types.ts`        | Browser-safe protocol types and fixed synthetic evidence/reason labels                      |
| `worker/review-session.ts`      | SQLite state, transitions, snapshots, history, idempotency receipts and cleanup alarms      |
| `tests/review/workflow.test.ts` | Integration checks in Workerd through Miniflare, with real SQLite storage                   |

Each session is a separate SQLite-backed Durable Object routed by a randomly generated UUID. Two independently generated 256-bit bearer capabilities authorize its demo roles. The database stores only their SHA-256 hashes. Tokens are returned once on creation, never placed in URLs, and excluded from application logs. Losing them means starting another demo.

The schema is created only when a session is initialized. Requests for guessed identifiers do not create application tables. A separate object named `allocation-gate` holds only a shared hourly counter; its RPC method has no external HTTP route.

## State transitions

| Current state                  | Command           | Required capability | Next state          |
| ------------------------------ | ----------------- | ------------------- | ------------------- |
| `draft` or `changes_requested` | `edit`            | `author` (Producer) | Unchanged           |
| `draft` or `changes_requested` | `submit`          | `author`            | `in_review`         |
| `in_review`                    | `request_changes` | `reviewer`          | `changes_requested` |
| `in_review`                    | `accept`          | `reviewer`          | `accepted`          |

Every successful command increments a global session `revision` and inserts a history event. Submission creates a new numbered snapshot in a separate table. Later draft edits never update old snapshots. Decisions must specify the active `submissionVersion`. Acceptance requires all three fixed evidence IDs in that submitted snapshot. These checks establish fixture membership, not the truth or quality of real accessibility testing.

State, any new snapshot, the history event and the command receipt are committed in one synchronous SQLite transaction. No asynchronous work separates its state read from its writes. Concurrent commands with the same expected revision cannot both apply.

History is append-only through this application API. It is not a cryptographically tamper-evident ledger or protection against an operator with database access.

## HTTP contract

All writes require an exact same-origin `Origin` header and `Content-Type: application/json`. Cross-site fetch metadata is rejected. API responses use `Cache-Control: no-store`; there are no cookies or permissive CORS headers.

| Method and path                                 | Request                                   | Success                                                                   |
| ----------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| `POST /api/review/sessions`                     | `{}`                                      | `201 { sessionId, expiresAt, capabilities: { author, reviewer }, state }` |
| `GET /api/review/sessions/:sessionId`           | `Authorization: Bearer <demo capability>` | `200 { state, replayed: false }`                                          |
| `POST /api/review/sessions/:sessionId/commands` | Bearer capability and one command below   | `200 { state, replayed }`                                                 |

Every command includes a fresh UUID `commandId` and integer `expectedRevision`:

```json
{
  "commandId": "1f64da06-3c7c-43ab-b838-416030804b23",
  "expectedRevision": 2,
  "action": "edit",
  "evidenceIds": ["keyboard", "contrast", "screen-reader"]
}
```

| Action            | Additional exact fields                                                    |
| ----------------- | -------------------------------------------------------------------------- |
| `edit`            | `evidenceIds`: unique subset of `keyboard`, `contrast`, `screen-reader`    |
| `submit`          | None; at least one saved evidence item is required                         |
| `request_changes` | `submissionVersion`; `reason`: `missing_evidence` or `verification_needed` |
| `accept`          | `submissionVersion`                                                        |

Unknown fields, duplicate evidence IDs, arbitrary text, unknown evidence, unsupported content types and malformed JSON are rejected before a command reaches storage. Session identifiers and command IDs must be canonical lowercase UUID v4 values. Body size is checked both from `Content-Length` when supplied and while reading bytes.

Errors use `{ error: { code, message }, currentRevision?, replayed? }`. Relevant statuses are 400 invalid input, 401 missing/wrong capability, 403 wrong role/origin, 404 unavailable session/route, 409 stale revision/version or invalid transition, 410 expired session, 413 oversized body, 415 content type, 422 incomplete evidence, 429 budget exhausted and 500 internal failure. Internal responses and application logs exclude exception details and request content.

## Retries and stale state

A command ID is scoped to its session. After authentication and schema validation, the server records both successful responses and domain rejections. Repeating the same normalized command with the same role and ID returns the original HTTP status and response with `replayed: true`, without another event or mutation. Reusing an ID with different input or another role returns `IDEMPOTENCY_CONFLICT`.

A replay can contain an older state because other commands may have succeeded since that receipt was created. Clients must fetch current state after a replay and must not replace newer state with an older revision. A stale command remains rejected on an exact retry even if the session later reaches that revision. Refresh, review the latest state, and create a **new** command ID to perform a new attempt. A retry after an ambiguous network failure retains the original ID and payload.

Malformed requests, failed authentication and requests rejected at the capacity limit do not create receipts. Session creation itself is not idempotent: retrying creation may allocate another expiring demo.

## Bounds and cleanup

- Sessions expire two hours after creation; the expiry is fixed, not extended by activity.
- Reads and commands reject expired sessions even when the cleanup alarm is delayed.
- The alarm deletes the database contents, including capability hashes, snapshots, events and receipts. After cleanup the API returns 404 rather than 410.
- At most 40 authenticated, valid command attempts are recorded per session, including domain rejections. Existing receipts remain replayable until expiry.
- A transactional global counter permits at most 60 session allocations per fixed UTC hour across all visitors. Exhaustion returns 429 with `Retry-After`; an alarm clears the expired counter.
- No model API, personal documents, arbitrary file storage, third-party notification or real external action is involved.

The shared allocation limit bounds demo database creation, not all inbound requests or all infrastructure charges. Any visitor can exhaust this shared budget. It is intentionally a small public demonstration, not a production abuse-control system or a per-user quota. Sessions and capabilities are not account authentication, revocation, organizational membership, or a confidential document service.

## Verification

Run with Node.js 22.12 or newer:

```sh
npm ci
npm run typecheck
npx vitest run tests/review/workflow.test.ts
npm run build:worker
```

The integration suite exercises actual Worker requests and SQLite Durable Objects, including:

- Full changes/resubmission/acceptance flow, frozen snapshots and ordered event history.
- Role enforcement, cross-session capability isolation and redacted public state.
- Concurrent revision conflicts and concurrent idempotent retries.
- Stored success/error receipts, stale revisions and reused-ID conflicts.
- Input/origin/body limits, incomplete acceptance and illegal transitions.
- No application tables for unknown session identifiers.
- State and receipts surviving a full Miniflare runtime disposal and restart against the same temporary disk directory.
- Expiry enforcement before cleanup, early-alarm rescheduling and deletion of expired SQLite data.
- Command and shared allocation budgets, including allocation-counter cleanup.

The tests add diagnostic RPC methods only to their in-memory bundle to inspect and trigger expiry. Those helpers are absent from the deployed Worker. They validate the actual alarm handler and its scheduled time without waiting two hours; they do not establish production alarm-delivery timing or production load performance.

The pinned Miniflare version is the runtime version used by the pinned Wrangler release. Its exported v4-option conversion adapter supplies configuration for this focused suite without replacing the repository’s existing Vitest setup.

Cloudflare references: [SQLite storage and transaction semantics](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), [Durable Objects testing](https://developers.cloudflare.com/durable-objects/examples/testing-with-durable-objects/), and [Miniflare](https://developers.cloudflare.com/workers/testing/miniflare/).
