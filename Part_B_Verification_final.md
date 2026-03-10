## Verifying Part B – Candidate Document Intake & Summary Workflow

Use the steps below to exercise the full NestJS service end‑to‑end.  
You should be able to run everything locally, switch between a fake LLM and real Google Gemini, and observe workspace scoping in the API.

---

### 1. Prerequisites

- Docker (Postgres container)
- Node 22+ & npm
- A terminal in `ts-service/`
- Optional Gemini API key (free from <https://aistudio.google.com/app/apikey>)

Set environment variables in `.env` (copy from `.env.example`):

```bash
cp .env.example .env
# at minimum:
DATABASE_URL=postgres://assessment_user:assessment_pass@localhost:5432/assessment_db
# enable real LLM if you have a key:
USE_REAL_LLM=true        # or false for fake provider
GEMINI_API_KEY=xxxxxx    # only needed if USE_REAL_LLM=true
```

---

### 2. Setup

1. Start Postgres:

   ```bash
   docker compose up -d postgres
   ```

2. Install dependencies and build:

   ```bash
   cd ts-service
   npm install
   ```

3. Run migrations:

   ```bash
   npm run migration:run
   ```

4. Start the service:

   ```bash
   npm run start:dev
   ```

The API will listen on `http://localhost:3000`.

---

### 3. E2E flow with `curl`

> Use the following headers on every request:
> 
> `x-user-id: user-1`  
> `x-workspace-id: workspace-1`  

_Assume a candidate already exists with id `abc-123` in workspace `workspace-1`.  
You can create one via the sample module or insert directly into the database._

1. **Upload a document**

   ```bash
   curl -X POST http://localhost:3000/candidates/abc-123/documents \
     -H "Content-Type: application/json" \
     -H "x-user-id: user-1" \
     -H "x-workspace-id: workspace-1" \
     -d '{
       "documentType":"resume",
       "fileName":"resume.txt",
       "rawText":"Experienced engineer with 5 years..."
     }'
   ```

   → returns JSON with saved document metadata.

2. **Request summary generation**

   ```bash
   curl -X POST http://localhost:3000/candidates/abc-123/summaries/generate \
     -H "x-user-id: user-1" \
     -H "x-workspace-id: workspace-1"
   ```

   → `202 Accepted`, response contains `summaryId`.

3. **Wait & list summaries**

   The in‑memory queue processes jobs immediately; you may inspect logs or simply poll:

   ```bash
   curl http://localhost:3000/candidates/abc-123/summaries \
     -H "x-user-id: user-1" \
     -H "x-workspace-id: workspace-1"
   ```

   → array of summaries, ordered newest first.

4. **Fetch a single summary**

   ```bash
   curl http://localhost:3000/candidates/abc-123/summaries/<summaryId> \
     -H "x-user-id: user-1" \
     -H "x-workspace-id: workspace-1"
   ```

5. **Workspace isolation**

   Use a different `x-workspace-id` (e.g. `workspace-2`) and repeat step 3/4; you should receive `404` for both list and single endpoints even though the IDs exist in the database.

---

### 4. Switching LLM provider

- **Fake provider (default/test)**:  
  Set `USE_REAL_LLM=false` or leave it unset.  
  Useful for development and automated tests – no external calls.

- **Real Gemini**:  
  Set `USE_REAL_LLM=true` and supply `GEMINI_API_KEY` in `.env`.  
  Expect a short delay (~1 – 3 s) while the model generates the JSON.  
  Watch the server logs for the prompt and any errors.

---

### 5. Running tests

```bash
npm run test       # unit tests (health & sample modules only)
npm run test:e2e   # end‑to‑end suite (starter health test)
```

> Note: current tests do **not** cover the candidate endpoints; they all run with the fake provider.  
> Adding more tests is encouraged (see snippet below).

---

### 6. Example Jest e2e test

_Add to `ts-service/test/candidate.e2e-spec.ts` for future use:_

```ts
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';

describe('Candidate workflow (e2e)', () => {
  let app: INestApplication;
  const headers = {
    'x-user-id': 'user-1',
    'x-workspace-id': 'workspace-1',
  };
  const candidateId = 'abc-123';

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  it('queues and returns a summary', async () => {
    // upload
    await request(app.getHttpServer())
      .post(`/candidates/${candidateId}/documents`)
      .set(headers)
      .send({ documentType: 'resume', fileName: 'a.txt', rawText: 'foo' });
    // generate
    const gen = await request(app.getHttpServer())
      .post(`/candidates/${candidateId}/summaries/generate`)
      .set(headers)
      .expect(202);
    const { summaryId } = gen.body;
    // list
    const list = await request(app.getHttpServer())
      .get(`/candidates/${candidateId}/summaries`)
      .set(headers)
      .expect(200);
    expect(list.body).toHaveLength(1);
    // fetch
    await request(app.getHttpServer())
      .get(`/candidates/${candidateId}/summaries/${summaryId}`)
      .set(headers)
      .expect(200);
  });

  afterAll(async () => await app.close());
});
```

---

### 7. Notes & tips

- Logs include queue activity and any LLM errors; watch the terminal after hitting `/generate`.
- Real Gemini calls may fail due to rate limits on the free tier; the error message is stored on the summary record.
- The fake queue processes instantly; in a real system you’d see a delay or a separate worker process.
- Use `USE_REAL_LLM=false` when running tests or demos to avoid consuming API quota.

---

This guide should give any reviewer a quick way to verify that all Part B functionality works as expected, and to explore the workspace boundaries and provider modes.