import { ReviewSession, type Env } from './review-session';
import {
  ApiFailure,
  UUID,
  capabilityFrom,
  hashCapability,
  newCapability,
  readJson,
  requireOrigin,
  validateCommand,
  validateCreate,
} from './review-validation';
export { ReviewSession };

const apiHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: apiHeaders });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      if (url.search)
        throw new ApiFailure(400, 'BAD_REQUEST', 'API requests do not accept query parameters.');
      if (url.pathname === '/api/review/sessions') {
        if (request.method !== 'POST')
          throw new ApiFailure(405, 'METHOD_NOT_ALLOWED', 'Use POST to create a demo session.');
        requireOrigin(request);
        validateCreate(await readJson(request));
        const allocation = await env.REVIEW_SESSIONS.getByName('allocation-gate').allocateSession();
        if (!allocation.allowed) {
          const response = json(
            {
              error: {
                code: 'RATE_LIMITED',
                message:
                  'The shared demo session budget is temporarily full. Try again after the hourly window resets.',
              },
              retryAfterSeconds: allocation.retryAfterSeconds,
            },
            429,
          );
          response.headers.set('Retry-After', String(allocation.retryAfterSeconds));
          return response;
        }
        const sessionId = crypto.randomUUID();
        const capabilities = { author: newCapability(), reviewer: newCapability() };
        const [authorHash, reviewerHash] = await Promise.all([
          hashCapability(capabilities.author),
          hashCapability(capabilities.reviewer),
        ]);
        const state = await env.REVIEW_SESSIONS.getByName(sessionId).initialize(
          sessionId,
          authorHash,
          reviewerHash,
        );
        return json({ sessionId, expiresAt: state.expiresAt, capabilities, state }, 201);
      }
      const match = /^\/api\/review\/sessions\/([^/]+)(\/commands)?$/.exec(url.pathname);
      if (!match || !UUID.test(match[1]!))
        throw new ApiFailure(404, 'NOT_FOUND', 'Unknown review API route.');
      const isCommand = Boolean(match[2]);
      if (request.method !== (isCommand ? 'POST' : 'GET'))
        throw new ApiFailure(
          405,
          'METHOD_NOT_ALLOWED',
          isCommand ? 'Use POST for commands.' : 'Use GET to read the session.',
        );
      if (isCommand) requireOrigin(request);
      const capabilityHash = await hashCapability(capabilityFrom(request));
      const stub = env.REVIEW_SESSIONS.getByName(match[1]!);
      const reply = isCommand
        ? await stub.execute(capabilityHash, validateCommand(await readJson(request)))
        : await stub.getState(capabilityHash);
      return json(reply.body, reply.status);
    } catch (error) {
      if (error instanceof ApiFailure) return json(error.body(), error.status);
      console.error('review_api_internal_error');
      return json(
        {
          error: {
            code: 'INTERNAL_ERROR',
            message:
              'The demo is temporarily unavailable. Retry the same command ID when applicable.',
          },
        },
        500,
      );
    }
  },
} satisfies ExportedHandler<Env>;
