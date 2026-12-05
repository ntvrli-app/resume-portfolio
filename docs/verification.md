# Verification record

Updated 5 December 2026. This record describes the public implementation and its tested boundaries, not production performance of a model or private commercial product.

## 5 December — broader portfolio and real review workflow

Formatting, frontend and Worker TypeScript checks, the production asset build and the Worker dry-run build passed. `npm test` passed 88 checks: 74 document/reliability engine tests and 14 Workerd/SQLite integration tests. The backend checks exercise real storage and runtime behavior, including restart persistence, role and session isolation, immutable submissions, concurrent updates, duplicate retries, failed-command replay, expiry, cleanup and storage limits. No backend tests were skipped.

The browser suite now has 32 desktop/mobile Chromium cases. New coverage includes Conduct’s case-study walkthrough, evidence filtering, the complete server workflow, preserved version one, session restoration, a response lost after commit, 503-after-commit recovery, and stale-view rejection. Local checks passed across the full run and focused rechecks after contrast and keyboard-scroll fixes. All 32 cases also passed against the hosted build: 28 passed the initial run, and the four lost-response/503 recovery cases passed a focused recheck with a 30-second expectation wait for inspection-proxy latency (the default five-second wait expired while the intercepted request was still in flight). Product code was unchanged for this recheck. Automated accessibility checks apply to those covered states; native assistive-technology testing remains separate.

The constrained execution host could not enumerate network interfaces. Local Worker tests used a temporary preload that falls back to the loopback interface only when the OS call fails; no application or committed runtime code was changed for this. Chromium was supplied through the existing `CHROMIUM_PATH` option. External browser checks use the inspection proxy as described below, with longer test waits for proxy latency; the application's request timeout and production security settings are unchanged.

Deployment: `d027ebea3c2d4b8fbba301e92a9a8ab0`, Worker `taahir-portfolio`, SQLite migration `review-v1`. The independently downloaded Worker module exactly matches the bundled module, SHA-256 `0ce2470ff08cc46ec301c46f548f20d1a078548b74fbb931cc9bd469a5dc214f`. The public HTML and social card also match the local build:

- HTML: `34c10604d640528fbe6ce548d9ed0c0d40978cabece2dbede91bf180dc50915d`
- Social card: `f51a0bdb52fbf00abef73e4c800f863e0d0fe4f043806b38448f0b3386096ee5`

A credential-pattern scan of the 39 changed/new files found no matching API/private-key patterns. This focused scan is not a complete security audit. No live model calls were made.

## 4 December — earlier local checks

- `npm run format:check`: passed.
- `npm run typecheck`: passed.
- `npm test`: 74 tests passed across the reliability and document engines.
- `npm run build`: passed; PDF parsing and both labs are separate lazy-loaded bundles.
- `npm run test:e2e`: 20 tests passed across desktop Chromium and an emulated iPhone viewport.
- Automated axe WCAG 2 A/AA and WCAG 2.1 AA checks in the browser flows: zero detected violations. This is not a complete accessibility certification.
- Production dependency audit at the initial build: zero reported vulnerabilities at check time. Pattern scan found no matching credential/private-key strings in source, fixtures, scripts or documentation.

Browser checks exercise navigation, mobile overflow, guarded and baseline evaluation, visible failure inspection, report downloads, document editing, stale-answer blocking, conflicts, file errors, text and PDF ingestion, exact source highlighting, and an OCR explanation for PDFs without selectable text. The additional polish checks cover direct hash and trailing-slash navigation, mobile menu dismissal and focus, keyboard-operated engineering controls and project disclosures, retained comparison reports, mobile detail containment, document status filters, repeated citation focus and sample resets. Desktop and mobile layouts, including expanded disclosures and comparison states, were inspected from screenshots. The homepage was also checked at 320px width.

## 4 December — earlier deployed checks

All twenty browser tests passed against https://taahir-portfolio.taahirbhamjee.workers.dev, including PDF workers, source citations, exports and mobile interaction. The deployed HTML SHA-256 matched `dist/index.html`, the social preview matched its source asset, and HTTP responses included the configured CSP, MIME-sniffing protection and referrer policy. Static deployment ID: `5536df6a9406481dbc578b464455b265`.

The execution environment routes external traffic through an HTTPS inspection proxy. Live browser tests used that proxy with a temporary local configuration allowing its CA; the committed test configuration retains normal certificate verification. A separate curl request using the environment's trusted CA verified the HTTPS response. No production TLS or security configuration was relaxed.

## Evaluation evidence

[Guarded report](evidence/guarded.json) and [baseline report](evidence/baseline.json) were generated by the CLI from the same twelve synthetic cases. Guarded replay passed 11/12; baseline passed 2/12. These are fixture regression outcomes, **not model accuracy scores**. The intentionally failing guarded case demonstrates that a real quote can support the wrong conclusion. Runtime measurements represent local execution only.

The optional live-model adapter was tested against mocked provider responses, including errors, cancellation and unavailable usage counts. No real model requests or charges were made during this build.

## Limits

Document extraction and question lookup are deterministic and schema-limited. There is no OCR, general-purpose natural-language reasoning, persistent document storage, or autonomous action execution. Live evaluation currently covers three evidence cases and simulates tools. Native Safari and Firefox were not exercised in this pass.
