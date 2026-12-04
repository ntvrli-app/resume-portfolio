# Taahir Bhamjee · Engineering portfolio

A portfolio you can inspect and run. This repository connects a professional website with two open-source engineering demonstrations: an **AI Agent Reliability Lab** and a **Document Intelligence Engine**.

Built by Taahir Bhamjee, founder of [NTVRLI](https://ntvrli.com), with React and TypeScript. The source in this repository is independent of private commercial projects. Examples use synthetic data.

[Open the portfolio](https://taahir-portfolio.taahirbhamjee.workers.dev) · [Reliability lab](https://taahir-portfolio.taahirbhamjee.workers.dev/labs/reliability) · [Document lab](https://taahir-portfolio.taahirbhamjee.workers.dev/labs/documents)

## Explore the work

| Part                         | What you can inspect                                                             | What it establishes                                                           |
| ---------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Portfolio website            | Project context, engineering decisions, working demonstrations and source links  | A navigable explanation of the work and its boundaries                        |
| Agent Reliability Lab        | Baseline and guarded fixture runs, case outcomes and decision traces             | How explicit controls can be exercised against reproducible failure scenarios |
| Document Intelligence Engine | Extracted fields, source evidence, conflicts, missing facts and grounded answers | How document processing can preserve evidence and expose uncertainty          |

The default demonstrations run locally in your browser without an account or API key. Reliability fixture results are **simulations**, not measured scores for a commercial model. Document extraction is **rule-based**, not a claim of general document understanding. An optional CLI provides a separate path for live-model evaluation with your own configured credentials.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Run the checks and production build:

```sh
npm run typecheck
npm test
npm run build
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
- [Static deployment](docs/deployment.md)
- [Contributing](CONTRIBUTING.md) and [security](SECURITY.md)

## Data and credentials

The browser demonstrations process content on the visitor’s device. They do not require an upload API. Use the included synthetic examples when reviewing the project.

Live evaluations are an explicit, separate operation and can send evaluation inputs to a model provider. Keep credentials in your local process environment. Never place credentials in frontend code, `VITE_` environment variables, committed files, reports or screenshots. Live-model usage may incur provider charges.

## License

The code and included synthetic fixtures are available under the [MIT License](LICENSE).
