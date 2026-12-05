# Architecture and tradeoffs

## Purpose

The website explains the work; the three embedded demonstrations make its behavior inspectable. The project favors a small, reproducible system whose claims can be checked from source.

The implementation is a React and TypeScript application built with Vite. Domain logic lives independently of UI components so it can be exercised directly in tests and, for reliability evaluation, through a command-line entry point.

## Execution boundaries

| Boundary             | Responsibility                                                     | Data handling                                    |
| -------------------- | ------------------------------------------------------------------ | ------------------------------------------------ |
| Portfolio UI         | Navigation, project explanations and interactive controls          | Displays project content and local results       |
| Reliability core     | Scenarios, policy behavior, graders and execution traces           | Uses synthetic fixtures by default               |
| Document core        | Classification, field extraction, citations and grounded questions | Operates on text supplied by the visitor         |
| Document input layer | Reads supported files and extracts text where available            | Runs in the browser; no upload service required  |
| Review API & SQLite  | Capability checks, frozen versions, decisions and receipts         | Fixed synthetic data, isolated two-hour sessions |
| Evaluation CLI       | Reproducible reports and optional provider integration             | Credentials remain outside the browser bundle    |

## Reliability pipeline

The lab separates the scenario, observed behavior, controls and grading. A fixture adapter supplies reproducible behavior; the selected policy mode determines which controls are applied. The grader evaluates observable outcomes against the scenario’s expectations. Reports retain per-case evidence so aggregate scores can be investigated.

Deterministic cases make regressions easy to reproduce. They do not estimate how frequently real models fail. An optional model adapter asks a provider for proposed plans on a small evidence-focused subset, then runs those plans through the local simulator. It does not dispatch real external agent tools. This creates a separate experiment with different provenance. Provider responses and failures must be reported as such, rather than quietly substituted with passing fixtures.

## Document pipeline

Supported input is converted into text, then classified and processed by deterministic extraction rules. Extracted fields retain quotes and line references to their source. Missing and conflicting facts remain visible. Question answering uses the facts that the engine can support and abstains when it cannot support an answer.

This design makes the chain from a displayed value to the source inspectable. It deliberately avoids presenting a numerical confidence score as a calibrated probability. A matching pattern is evidence of a match, not proof that the original document is accurate.

The current parser recognizes explicit label/value text and comma-delimited CSV. It does not infer fields from arbitrary prose. Invoice fields include invoice number, supplier, customer, total, currency and due date. Lease fields include tenant, landlord, property, rent, currency, start/end dates, deposit and payment due. Conflicting values cause abstention. ISO calendar dates are validated; ambiguous numeric dates are flagged and their original representation is preserved.

Citations retain exact raw source quotes. Line numbers are 1-based and inclusive. Character offsets use JavaScript UTF-16 indexing: the start is inclusive and the end exclusive, so `text.slice(startOffset, endOffset)` reproduces the quote. Input is limited to 120,000 characters; CSV parsing allows at most 2,000 rows and 100 columns. The question router handles named fields and abstains on unsupported requests. It performs no formula evaluation, OCR or legal assessment.

## Deliberate choices

| Choice                                  | Benefit                                                                   | Cost or limitation                                                          |
| --------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Browser-local document/reliability labs | No account setup, server-side document store or API charge for a reviewer | Browser memory and text-extraction limits apply                             |
| TypeScript domain modules               | Shared types and direct unit tests                                        | Runtime input still requires validation                                     |
| Deterministic fixture suite             | Reproducible failure and recovery examples                                | Does not establish model quality or production safety                       |
| Source-backed extraction                | Reviewable values and explicit gaps                                       | Layout variation and unfamiliar labels can reduce recall                    |
| Separate live CLI                       | Credentials stay out of a public website                                  | A reviewer must configure a provider to measure real model behavior         |
| SQLite per review session               | Atomic changes and separate data per demonstration                        | No real identities, cross-session collaboration, or production tenant claim |

## Server-backed review workflow

The review lab is an independently implemented public example. It demonstrates UI → HTTP API → server validation → SQLite transaction → receipt and visible history. It does not contain Conduct source. See [the API, schema, invariants and limits](review-workflow.md).

The document and reliability engines remain browser-local. Only `/api/*` runs through the Worker; other requests use Cloudflare static assets. Code splitting keeps the three workspaces separate.

## Extension points

A production system could add real authenticated identities, encrypted document storage, queues, production tenant boundaries and provider budgets. Those features require a concrete use case and threat model. Their absence here is a scope boundary, not an implemented service hidden behind a demo.

See [the roadmap](roadmap.md) for the next useful steps and [the evaluation protocol](evaluation.md) for what the current evidence can establish.
