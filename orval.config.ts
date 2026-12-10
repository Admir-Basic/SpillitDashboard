import { defineConfig } from 'orval';

/**
 * Generates the typed API client from the backend OpenAPI contract.
 * Run via `pnpm api:generate` (scripts/api-generate.mjs), not orval directly.
 *
 * Spec source: `API_SPEC_URL` (e.g. https://api.spillit.app/docs-json) or the
 * sibling backend repo's committed contract.
 */
const spec = process.env.API_SPEC_URL || '../spillit-backend/contracts/openapi.json';

export default defineConfig({
  spillit: {
    input: { target: spec },
    output: {
      mode: 'tags-split',
      target: 'src/api/generated/endpoints',
      schemas: 'src/api/generated/model',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      override: {
        mutator: { path: 'src/api/client.ts', name: 'customFetch' },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
});
