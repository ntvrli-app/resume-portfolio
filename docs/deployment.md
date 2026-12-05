# Deployment

The production build combines static React assets with a Worker and SQLite-backed Durable Objects for the synthetic review lab. Document processing and reliability fixtures run on the visitor’s device. No model API key, document bucket, external database credentials or additional domain is needed.

## Deploy with Wrangler

Authenticate Wrangler to the intended Cloudflare account using its documented login or a suitably scoped token in your local environment. Do not store a token in this repository.

From the repository root:

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run build:worker
npm exec -- wrangler deploy
```

Review the target account and worker name before publishing. The committed `wrangler.jsonc` names `taahir-portfolio` and serves `dist/`. It declares `worker/index.ts`, an `ASSETS` binding, and `REVIEW_SESSIONS` using the `ReviewSession` class. The `review-v1` migration creates the SQLite-backed namespace. Keep its migration history in future deployments. No custom domain is configured.

## Routing and headers

SPA navigation falls back to `index.html`; the client owns page selection. The `_headers` file in `public/` is copied into the build and controls the deployed responses. It limits scripts, connections and fonts to the same origin, allows local blob workers for PDF processing, disallows framing and disables MIME sniffing. Inline styles remain allowed for dynamic UI rendering. Content-hashed assets receive long-lived immutable caching.

API routes execute the Worker first and return JSON with no-store headers; they must never fall back to the SPA. The static `_headers` policy does not automatically apply to Worker responses, so the API sets its own security headers.

After deployment, verify the home page, all three demonstrations, direct navigation, file processing, console errors and security headers on the live URL. A successful build is not deployment evidence.

## Optional direct-upload preparation

For environments that use the Cloudflare API instead of Wrangler, the repository includes a preparation-only script:

```sh
node scripts/build-asset-manifest.mjs --out /tmp/portfolio-assets
```

It reads `dist/` and writes the path/hash/size manifest, base64 asset parts and routing/header configuration under the system temporary directory. It makes no API calls and accepts no credentials. Re-run it after rebuilding. The generated files are temporary deployment material and should not be committed.

The direct-upload sequence is documented by [Cloudflare](https://developers.cloudflare.com/workers/static-assets/direct-upload/): register the complete manifest, upload the requested buckets using the short-lived upload token, and attach the completion token to a Worker version together with the bundled module, ASSETS and Durable Object bindings, and first-deployment migration metadata. Do not use a static-only upload, which would remove the review API. Configuration files such as `_headers` are metadata, not publicly served assets. Treat upload and completion tokens as credentials; do not print, commit or include them in a deployment report.
