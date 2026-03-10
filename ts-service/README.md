# TalentFlow TypeScript Service Starter

NestJS starter service for the backend assessment.

This service includes:

- Nest bootstrap with global validation
- TypeORM + migration setup
- Fake auth context (`x-user-id`, `x-workspace-id`)
- Tiny workspace-scoped sample module
- Queue abstraction module
- LLM provider abstraction with a fake summarization provider
- Jest test setup

The assessment-specific candidate document and summary workflow is intentionally not implemented.

## Prerequisites

- Node.js 22+
- npm
- PostgreSQL running from repository root:

```bash
docker compose up -d postgres
```

## Setup

```bash
cd ts-service
npm install          # installs project dependencies (includes @google/generative-ai via package.json)
# if you add new deps manually:
# npm install @google/generative-ai @nestjs/config
cp .env.example .env
```

After copying, edit `.env` to provide at least `DATABASE_URL`.  Optionally set `USE_REAL_LLM` and `GEMINI_API_KEY` as described below.

## Environment

- `PORT`
- `DATABASE_URL`
- `NODE_ENV`
- `USE_REAL_LLM` (set to `true` to enable Gemini provider)
- `GEMINI_API_KEY` (required only if `USE_REAL_LLM=true`)

Do not commit API keys or secrets.

### Setting Up Gemini API (Optional)

To use the real Google Gemini provider for candidate summaries:

1. Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Add to your `.env` file:
   ```
   USE_REAL_LLM=true
   GEMINI_API_KEY=your-actual-api-key-here
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

**Note:** Tests use the `FakeSummarizationProvider` and do not require a real API key. The fake provider is used by default when `USE_REAL_LLM` is not set to `true` or when `GEMINI_API_KEY` is missing.

## Run Migrations

```bash
cd ts-service
npm run migration:run
```

## Run Service

```bash
cd ts-service
npm run start:dev
```

## Run Tests

```bash
cd ts-service
npm test          # unit tests + integration tests
npm run test:e2e   # end-to-end suite
```

*Tests use the fake summarization provider and do **not** perform live Gemini API calls.*

## Assumptions & Tradeoffs

- Document uploads expect `rawText` in request body; multipart/file parsing was omitted for simplicity and easier automated testing.
- Queue is an in‑memory stub which processes jobs immediately. In production a persistent system (e.g. BullMQ/Redis) with retries/backoff would be preferable.
- Access control returns 404 for invalid candidate/summary IDs rather than 403, hiding resource existence across workspaces.
- Gemini model `gemini-1.5-flash` chosen for speed and cost; prompt enforces strict JSON output to ease parsing.
- Summary list endpoint has no pagination; workloads assumed small for assessment scope.
- Failed jobs are not retried; real systems would add retry logic and error monitoring.

## Fake Auth Headers

Sample endpoints in this starter are protected by a fake local auth guard.
Include these headers in requests:

- `x-user-id`: any non-empty string (example: `user-1`)
- `x-workspace-id`: workspace identifier used for scoping (example: `workspace-1`)

## Layout Highlights

- `src/auth/`: fake auth guard, user decorator, auth types
- `src/entities/`: starter entities + candidate document/summary entities
- `src/candidate/`: candidate module (controller/service/dto)
- `src/queue/`: in-memory queue abstraction with worker support
- `src/llm/`: summarization provider interface, fake provider, and Gemini provider
- `src/migrations/`: TypeORM migration files
