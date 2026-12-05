# Engineering portfolio

This public repository belongs to Taahir Bhamjee. Keep its implementation independent of private commercial projects. Use synthetic examples; never publish credentials, personal documents, unsupported career claims, or fabricated measurements.

The connected parts are the Conduct case study and portfolio UI, the independent server-backed Review Workflow Lab, a deterministic agent reliability evaluation harness with an optional server-side live-model adapter, and a browser-local document extraction engine. Clearly distinguish fixture replay from model inference, rule-based lookup from generative answers, and source membership from semantic support.

Browser code must never import the OpenAI adapter or include an API key. Live evaluation requires explicit operator invocation and can incur charges; do not run it as part of routine checks. Uploaded documents stay on the visitor's device. Only the synthetic review lab uses the Worker API and isolated SQLite Durable Objects. It has no document upload API. Switchable demo capabilities do not establish real user identity. Keep session creation and commands bounded, preserve frozen history, and test permissions, stale state, retries, expiry and persistence against the real local Worker runtime.

Use Node.js >=22.12 and the lockfile. Before delivery run `npm run typecheck`, `npm test`, `npm run build`, `npm run build:worker`, and `npm run test:e2e` for relevant interface changes. Tests cover desktop and mobile Chromium; set CHROMIUM_PATH only when using an existing compatible binary. Preserve the intentionally failing semantic-gap evaluation fixture and the passing regression test that documents it.

Use a feature branch and keep docs/project-state.md current at meaningful handoffs. Deploy only to this portfolio's resource, as configured in wrangler.jsonc; do not alter other projects or domains.
