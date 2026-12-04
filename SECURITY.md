# Security

## Scope

The default application is a local-processing demonstration. The reliability suite uses synthetic fixtures, and document processing occurs in the visitor’s browser. The optional live evaluation path uses credentials supplied to the local process and can send synthetic prompts to a configured provider.

No security certification, complete prompt-injection protection or production tenant isolation is claimed.

## Reporting

For non-sensitive bugs, open a GitHub issue with a synthetic reproduction and the affected revision. Do not post credentials, private documents or exploitable sensitive details in a public issue.

If GitHub private vulnerability reporting is enabled for this repository, use its **Security → Report a vulnerability** flow. Otherwise contact the maintainer through the contact route on [NTVRLI](https://ntvrli.com) to arrange a private report. Do not assume this repository has a monitored emergency-response service.

## Credential handling

- Keep API keys in a local process environment or an appropriate secret manager.
- Never use a `VITE_` prefix for a secret; frontend build variables can be included in public assets.
- Do not commit `.env` files, provider responses containing sensitive material, or private evaluation inputs.
- If a credential is exposed, revoke or rotate it with the provider; deleting it from a later commit is insufficient.

Use synthetic documents when demonstrating or reporting parser behavior. Treat unsupported or ambiguous output as requiring review.
