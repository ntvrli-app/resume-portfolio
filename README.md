# Taahir Bhamjee · Engineering portfolio

A portfolio you can inspect and run. Conduct is the flagship case study; three independent public labs demonstrate the implementation: a **Review Workflow Lab**, an **AI Agent Reliability Lab**, and a **Document Intelligence Engine**. The [engineering evidence map](docs/skills-evidence.md) connects capabilities to working features, source and checks.

Built by Taahir Bhamjee, sole software creator of Conduct, co-founder of Onwid, and founder of [NTVRLI](https://ntvrli.com), with React, TypeScript, Cloudflare Workers and SQLite-backed Durable Objects. The source in this repository is independent of private commercial projects. Examples use synthetic data.

[Open the portfolio](https://taahir-portfolio.taahirbhamjee.workers.dev) · [Conduct case study](https://taahir-portfolio.taahirbhamjee.workers.dev/conduct) · [Review workflow](https://taahir-portfolio.taahirbhamjee.workers.dev/labs/review) · [Reliability lab](https://taahir-portfolio.taahirbhamjee.workers.dev/labs/reliability) · [Document lab](https://taahir-portfolio.taahirbhamjee.workers.dev/labs/documents)

## Explore the work

| Part                         | What you can inspect                                                                      | What it establishes                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Portfolio website            | Project context, engineering decisions, working demonstrations and source links           | A navigable explanation of the work and its boundaries                                       |
| Review Workflow Lab          | Submit, revise and accept frozen versions through a real API and temporary SQLite storage | Server-enforced demo capabilities, state transitions, idempotency and optimistic concurrency |
| Agent Reliability Lab        | Baseline and guarded fixture runs, case outcomes and decision traces                      | How explicit controls can be exercised against reproducible failure scenarios                |
| Document Intelligence Engine | Extracted fields, source evidence, conflicts, missing facts and grounded answers          | How document processing can preserve evidence and expose uncertainty                         |

No account or model API key is needed. The review lab runs on a real server with an isolated, two-hour synthetic session; its two switchable roles use demo capabilities, not authenticated human identities. Document processing and reliability fixtures run locally in your browser. Reliability fixture results are **simulations**, not measured scores for a commercial model. Document extraction is **rule-based**, not a claim of general document understanding. An optional CLI provides a separate path for live-model evaluation with your own configured credentials.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

The development command starts Vite on port 5173 and a local Worker on port 8787, using local SQLite storage. It does not connect to the hosted database.

Run the checks and production build:

```sh
npm run typecheck
npm test
npm run build
npm run build:worker
npx playwright install chromium
npm run test:e2e
```

Run the reproducible reliability evaluation:

```sh
npm run evaluate
```

See [the evaluation protocol](docs/evaluation.md) before interpreting a report or enabling live requests. No live API call is required to build, run the default demonstrations or execute the tests.

## Engineering notes

- [Verification record](docs/verification.md)
- [Recorded fixture reports](docs/evidence) — local replay, not a model benchmark
- [Architecture and tradeoffs](docs/architecture.md)
- [Evaluation protocol and limitations](docs/evaluation.md)
- [Five-minute technical walkthrough](docs/interview-walkthrough.md)
- [Scope and next steps](docs/roadmap.md)
- [Current project state](docs/project-state.md)
- [Deployment](docs/deployment.md)
- [Contributing](CONTRIBUTING.md) and [security](SECURITY.md)

## Data and credentials

Documents stay on the visitor’s device. The review API accepts only fixed synthetic evidence identifiers and decisions; it has no document upload or free-text endpoint. A random session and role capabilities are held in sessionStorage for reloads. Server state expires after two hours. See [review architecture](docs/review-workflow.md) for isolation, retention and operating limits.

Live evaluations are an explicit, separate operation and can send evaluation inputs to a model provider. Keep credentials in your local process environment. Never place credentials in frontend code, `VITE_` environment variables, committed files, reports or screenshots. Live-model usage may incur provider charges.

## License

The code and included synthetic fixtures are available under the [MIT License](LICENSE).
