# Contributing

This project values changes that make behavior easier to verify. A small, well-explained failure case is as useful as a new feature.

## Local workflow

Use Node.js 22.12 or newer and npm. Create a branch, install the locked dependencies and run the application:

```sh
npm ci
npm run dev
```

Before opening a pull request:

```sh
npm run typecheck
npm test
npm run build
```

Describe the concrete behavior that changed, why it matters and which checks you ran. Include a synthetic reproduction for document or evaluation bugs. For UI changes, check keyboard navigation and narrow screens as well as desktop.

## Evaluation changes

Keep scenario expectations separate from the implementation being assessed. Do not change an expected outcome solely to make a score improve. Explain changes to case sets and preserve provenance when sharing reports.

## Data and scope

Do not submit credentials, private documents, customer data or commercial source code. Use invented examples with enough detail to reproduce the issue. Keep provider calls opt-in and out of the public client bundle.

See [SECURITY.md](SECURITY.md) for reporting a sensitive issue.
