# Scope and next steps

This repository is an inspectable engineering portfolio and demonstration suite. It is not presented as a production SaaS service or a general-purpose AI safety benchmark.

## Current delivery scope

- A Conduct-first professional portfolio, case study, and source-linked skills evidence.
- A real server-backed review workflow with isolated SQLite sessions, versioned submissions, demo capabilities, conflict checks and retry receipts.
- A reproducible reliability lab with baseline and guarded fixture modes, traces and per-case grading.
- A separately configured live-model evaluation path.
- A local document engine that preserves field evidence, exposes conflicts and missing facts, and answers supported questions.
- Synthetic examples, focused tests, a production build and continuous-integration checks.

Consult [project state](project-state.md) for verified delivery status. Scope items are not a substitute for recorded test or deployment evidence.

## Next useful work

| Priority | Work                                     | Evidence needed before claiming success                                                |
| -------- | ---------------------------------------- | -------------------------------------------------------------------------------------- |
| 1        | Independently authored reliability cases | New cases reviewed without changing expectations to match results                      |
| 2        | Versioned live-model comparisons         | Repeated runs with model/settings provenance, complete failures and usage              |
| 3        | Labeled document corpus                  | Field-level precision/recall, abstentions, conflict detection and citation correctness |
| 4        | Broader document ingestion               | Tests for page order, tables, scanning and parser failures                             |
| 5        | Durable evaluation history               | Authenticated access, retention rules and reproducible report comparisons              |

## Outside the present scope

There are no claims of certified safety, universal prompt-injection protection, legal interpretation, calibrated confidence probabilities, OCR accuracy or production tenant isolation. Commercial product code and private customer data do not belong in this public repository.
