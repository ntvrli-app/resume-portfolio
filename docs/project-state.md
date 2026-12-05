# Project state

Date: 2026-12-05

## Outcome

The integrated public engineering portfolio for Taahir Bhamjee is implemented and deployed: a Conduct-led professional website and case study, a source-linked skills evidence map, a Review Workflow Lab, an Agent Reliability Lab and a Document Intelligence Engine. Repository: `ntvrli-app/resume-portfolio`; source branch: `feat/engineering-portfolio`.

Preview: https://taahir-portfolio.taahirbhamjee.workers.dev

Cloudflare Worker: `taahir-portfolio`. The 5 December build adds a Worker API and SQLite Durable Objects for isolated synthetic review sessions. There is no runtime model API, document upload or API secret. Verified deployment: `d027ebea3c2d4b8fbba301e92a9a8ab0`; SQLite migration `review-v1`.

## Starting point and delivered scope

The repository initially contained only a starter README. The implementation includes responsive and accessible React workspaces, twelve reliability fixtures with baseline/guarded comparisons and exportable traces, optional CLI-only live-model proposals, local invoice/lease extraction with cited facts and conflict handling, TXT/Markdown/CSV/PDF ingestion, reproducible tests, CI, documentation, and a technical interview walkthrough.

The public examples use synthetic data. Default demonstrations run locally without paid API requests. Private commercial source, personal documents and unverified career or model-performance claims are excluded.

## 5 December build

Current employer and GitHub guidance informed a broad software/product engineering presentation. Conduct now establishes system-level ownership; the public repository demonstrates implementation. See [research and direction](portfolio-direction.md) and [skills evidence](skills-evidence.md).

The new lab supports producer submission, reviewer changes, corrected resubmission and acceptance through a real API. Server capabilities, current revisions, frozen history and idempotency are verified against native Workerd/SQLite. Sessions expire after two hours; storage growth is bounded. Roles are intentionally switchable demo capabilities, not authenticated human identities.

Local validation: formatting and frontend/Worker type checks pass; 74 engine tests and 14 Workerd/SQLite integration tests pass. The 32 desktop/mobile browser cases passed across the full run and targeted rechecks after accessibility fixes. Production asset and Worker builds pass. New case-study/evidence layouts were visually inspected at 1440px and 390px. All 32 browser cases also passed against the deployed app across the main run and a four-case recovery recheck with a longer expectation wait for the inspection proxy. The hosted Worker module, HTML and social card match the local build bytes. See [verification details](verification.md).

## Earlier verification

The polish pass adds an interactive engineering explainer, project decision disclosures, clearer typography and contact action, accessible sticky navigation, direct hash/trailing-slash routing, baseline/guarded comparisons with retained reports, document status filters and citation return navigation, and a branded social sharing card.

Formatting, TypeScript, 74 engine tests, production build and 20 desktop/mobile Chromium browser checks passed locally. Automated accessibility checks reported no violations in the covered states; layouts were inspected from screenshots. Source processing and PDF behavior were exercised in a real browser. The same twenty browser checks also passed against the deployed URL. The public root returned HTTP 200 with the expected CSP; the deployed HTML and social image SHA-256 hashes match the local build. See [verification details](verification.md) and the [recorded fixture reports](evidence).

## Remaining limits

The default reliability run is a simulation, not a model leaderboard. The document engine uses explicit parsing rules and field lookup; it is not a general semantic reader and does not perform OCR. One guarded fixture deliberately exposes the difference between matching a quote and proving its meaning. Live model calls were not made, and no model accuracy result is claimed. Native Safari and Firefox remain untested.

## Follow-up

Review the deployed experience and the feature-branch pull request. The default branch remains available for a deliberate merge after review. The [roadmap](roadmap.md) lists scoped next experiments rather than implying they are implemented.
