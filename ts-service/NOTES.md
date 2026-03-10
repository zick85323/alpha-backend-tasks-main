# Notes and Design Decisions

These notes capture rationale, schema choices, and areas for improvement related to the TalentFlow NestJS service (Part B).

## Design Decisions

- **Modular architecture**: candidate-related code lives in a dedicated `CandidateModule` with controller/service/DTO separation, keeping domain logic encapsulated and tests scoped.
- **LLM Provider Abstraction**: `SummarizationProvider` interface allows swapping between fake and real providers without touching business logic. `FakeSummarizationProvider` is used in tests and when no API key is configured; `GeminiSummarizationProvider` implements real API calls.
- **Workspace Ownership Enforcement**: every service method performing data access verifies the candidate (and summaries) belong to the requesting user's workspace. This check occurs at the service layer and leads to `NotFoundException` responses to avoid leaking existence of other workspaces' resources.
- **Status Enum & Transitions**: `CandidateSummaryStatus` includes `PENDING`, `PROCESSING`, `COMPLETED`, and `FAILED`. The worker updates statuses explicitly for better observability and potential UI integration.
- **Structured Prompting & Validation**: the Gemini provider constructs a detailed prompt requesting exact JSON, then parses and validates the output strictly. This guards against LLM hallucination and ensures stored summaries meet expectations.

## Schema Decisions

- **Normalization**: `candidate_documents` and `candidate_summaries` tables are separate, each referencing `sample_candidates` by `candidateId`. This allows multiple docs and summaries per candidate.
- **Simple Text Fields**: strengths, concerns, and summary are stored as plain strings. The former two use newline-separated bullets to keep the schema simple while allowing some structure.
- **No Soft Deletes or Audit Trails**: scope was limited to primary functionality; deletion/versioning was omitted.
- **Provider Metadata**: `provider`, `promptVersion`, and `errorMessage` fields on summaries support debugging and future analytics.

## Future Improvements

- Add multipart file upload + actual storage (disk or S3) with text extraction.
- Migrate queue to a persistent broker (e.g. BullMQ with Redis) and implement retry/backoff policies.
- Implement pagination, filtering, and possibly workspace-wide summary listing in API endpoints.
- Enhance LLM output validation using a schema library like Zod or io-ts for stronger guarantees.
- Introduce unit/integration tests for the worker and provider implementations, mocking external calls.
- Add rate limiting or caching to reduce Gemini API usage and control costs.
- Consider more granular access control (e.g., roles) and auditing.

---

These notes can be referenced by reviewers or future maintainers to understand tradeoffs and planned enhancements.