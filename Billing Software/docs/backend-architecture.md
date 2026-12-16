# Backend Architecture

## Status and scope

This document describes the production target for VyaparMP and separates it from
what is currently implemented. The repository contains .NET API project
scaffolds, a YARP gateway configuration, local Redis/RabbitMQ containers, an
Auth API, and a Business API backed by a shared MySQL database. The versioned
migrations create the baseline module tables and business membership records.
OTP/session authentication and the initial business create/list flow are
implemented. Product, party, sales, and other business workflows, production
identity, broader authorization, messaging, and production deployment are not
implemented yet.

Treat this as an architecture decision and implementation guide, not evidence
that the system is production-ready.

## Current request flow

The intended local flow is:

```text
Client -> ApiGateway (YARP) -> selected service API
```

`src/ApiGateway/appsettings.json` maps `/api/v1/{area}/...` paths to individual
service clusters. Those destinations currently use `localhost` ports, so this
configuration is only suitable for a local process setup and is not a
production service-discovery configuration. Check each service's launch profile
before running it with the gateway; the configured destination ports and
launch-profile ports need to agree.

The Business API exposes authenticated `GET` and `POST /api/v1/businesses`
routes. Business creation writes the business, owner membership, settings, and
active financial year. The other service APIs currently expose basic health
routes and template WeatherForecast endpoints. Their `Application`, `Domain`,
and `Infrastructure` projects are mostly empty scaffolds and do not yet
register database access or message consumers.
The existing `TenantContext` and `Money` types in `BuildingBlocks` are
primitives only; they do not enforce tenant isolation or accounting rules.

## Production target

```text
 Web / Mobile clients
         |
   DNS + TLS + WAF
         |
  Load balancer / ingress
         |
   API Gateway (YARP)
   - routing, request limits, correlation
   - no business rules or trusted tenant selection
         |
   +-----+-----------------------------+
   |                                   |
 Auth / Identity                 Business APIs
 (OIDC/JWT issuer)               (private network)
   |                                   |
   |                         +---------+----------+
   |                         |                    |
   |                    synchronous API      async events
   |                         |                    |
   +-------------------------+-------------- RabbitMQ
                             |                    |
                  service-owned data tables  Notification workers
                  (MySQL)                         |
                                             Email / SMS providers
```

Shared operational services:

```text
Secrets manager | Redis (optional cache) | OpenTelemetry collector
Central logs    | Metrics and alerts      | MySQL backups / restore
```

The gateway should be the public entry point. Service APIs, databases, Redis,
and RabbitMQ should not be publicly reachable. Run multiple stateless API
instances behind the ingress when availability or load requires it.

## Service and data ownership

Keep the existing bounded contexts, but deploy a service independently only
when it has a clear data owner, operational need, and useful failure boundary.
Avoid creating distributed transactions between services.

| Service | Owns |
|---|---|
| Auth | Credentials, sessions/refresh-token families, identity and token issuance |
| User | User profile and membership relationships |
| Business | Businesses, branches, financial years, and business settings |
| Product | Product catalogue, units, categories, and tax configuration |
| Party | Customer and supplier records |
| Inventory | Stock ledger, balances, warehouses, and stock adjustments |
| Sales | Quotations, sales invoices, returns, and sales lifecycle |
| Purchase | Purchase invoices and purchase returns |
| Billing | Platform subscriptions and plans; not customer sales invoices |
| Payment | Payment records, allocations, and provider/webhook integration |
| Accounting | Chart of accounts, journal entries, and ledger posting |
| Expense | Expense records and categories |
| Report | Read-optimized reporting projections; no writes to another service's tables |
| Notification | Notification delivery and retry state |

The current deployment uses one physical MySQL database with module-owned table
groups, initialized by `database/migrations/001_initial_modules.sql`. This is an
operational consolidation, not permission for services to read or write one
another's tables. As the APIs are implemented, each service must access only its
owned tables and maintain its own migrations. Separate databases can be adopted
later without changing service ownership boundaries.

The current Business API onboarding flow is an explicit local-MVP exception: it
checks Auth's persisted session and User identity tables in the shared database.
Replace this cross-service table access with a validated identity contract
before treating the API as production-ready.

## API and request flow

1. A client calls a versioned HTTPS endpoint through the public gateway.
2. The gateway applies request-size and rate limits, assigns or forwards a
   correlation ID, and routes the request. It does not choose the business
   tenant on the caller's behalf.
3. The production design requires each service to validate the access token
   (issuer, audience, signature, expiry) and authorize the operation. The local
   Auth implementation currently issues opaque bearer sessions; the Business
   API checks the stored session hash and business membership.
4. The service resolves the active business and branch from authenticated
   membership/claims plus a server-side membership check. Never trust a
   `BusinessId` supplied only in a request body or arbitrary header.
5. The service validates input and executes its own use case and database
   transaction.
6. It returns a consistent HTTP response with a trace/correlation ID. Errors
   must not expose secrets, SQL details, or stack traces to clients.

Use `/api/v1/...` consistently. Define OpenAPI contracts for public APIs and
backward-compatible changes. Use pagination, stable sorting, and bounded page
sizes for list endpoints. Use idempotency keys for retryable financial
commands and payment operations.

## Tenant isolation and authorization

- Every tenant-owned row includes a non-null `BusinessId`; include `BranchId`
  where the business rule is branch-scoped.
- Obtain tenant context only after validating identity and membership.
- The current Business API membership check applies only to business
  create/list operations; it is not yet a complete authorization boundary for
  the remaining modules.
- Apply tenant predicates in the persistence boundary for every read, update,
  delete, and uniqueness check. Add database constraints/indexes that include
  `BusinessId`; database-level row policies, where supported, are defense in
  depth, not a replacement for application authorization.
- Test that a user from one business cannot read or mutate another business's
  records, including by changing IDs, filters, exports, or nested resource IDs.
- Use explicit permissions/roles for actions such as posting journals, changing
  stock, refunds, and business administration. Deny by default.
- Keep secrets in a managed secrets store. Use short-lived access tokens and
  rotate refresh tokens with reuse detection. Prefer an established OIDC
  provider or a carefully reviewed identity implementation over custom
  cryptography.

## Persistence and financial correctness

- Use EF Core or another chosen data-access library within the owning
  `Infrastructure` project; keep domain rules independent of the database.
- Use decimal types with explicit precision/scale for amounts and tax. Never
  use floating-point types for money.
- Persist posted financial documents and stock movements as append-only history.
  Correct them through cancellation/reversal/return workflows, not silent edits.
- Generate invoice numbers atomically per business and financial year using a
  database transaction and a unique constraint. Do not rely on an in-memory
  counter.
- Keep each local business operation atomic in its service database. For
  example, posting a sales invoice and recording its outbox event must commit
  in the same Sales database transaction.
- Version and review database migrations. Back up production data and regularly
  test restore procedures before deploying schema changes.

## Service communication and consistency

- Use synchronous HTTP for user-facing operations that need an immediate
  response and have a clear owning service.
- Use RabbitMQ for durable business events and background work, not as a
  replacement for all request/response APIs.
- Publish integration events using a transactional outbox. Consumers must be
  idempotent and record processed message IDs. Configure bounded retries,
  backoff, dead-letter queues, and a documented replay procedure.
- Use a saga/process manager for cross-service workflows. Do not attempt a
  distributed SQL transaction.
- Treat reports and caches as eventually consistent projections. Define the
  maximum acceptable staleness for each report.

Example sales flow:

```text
Sales API transaction:
  validate request + reserve invoice number + save invoice + save outbox event
                         |
                    outbox worker
                         v
                SalesInvoicePosted event
                 /                 \
       Inventory consumer      Accounting consumer
       stock movement          balanced journal
                 \                 /
                  idempotent retry
```

Define explicit states and compensating actions for failures such as stock
reservation failure or accounting posting failure. A successful sales API
response must not imply that every asynchronous projection has completed.

## Caching

Redis is optional and should be introduced only for measured use cases such as
short-lived reference data, rate-limit counters, or expensive read projections.
The database remains the source of truth. Define cache keys with tenant and
version boundaries, TTLs, invalidation behavior, and acceptable staleness.
Never cache authorization decisions or tenant-sensitive responses without a
correct tenant/user key. Financial writes must not depend on cache availability.

## Reliability and operations

- Expose separate liveness and readiness health checks. Readiness should check
  only dependencies required to serve traffic; do not leak dependency details
  from a public health endpoint.
- Configure timeouts and bounded retries for remote calls. Retry only
  idempotent operations; use a circuit breaker where dependency failure can
  otherwise cascade.
- Use structured logs, distributed traces, and metrics with trace IDs. Do not
  log credentials, access tokens, payment secrets, or unnecessary personal data.
- Alert on error rates, latency, queue age/depth, dead-letter growth, database
  saturation, and failed backups.
- Use graceful shutdown and health-based traffic draining for workers and APIs.
- Apply resource limits, non-root containers, patched base images, TLS, and
  network policies. Keep production configuration separate from local
  `appsettings` and Docker Compose.
- Deploy via CI/CD with build, test, dependency/security checks, migration
  review, and staged rollout/rollback procedures.

## Suggested implementation sequence

1. **Foundation:** standard API error handling, validation, structured logging,
   trace/correlation IDs, readiness/liveness, configuration, and CI build/test.
2. **Identity and tenancy:** select the identity model, validate tokens, enforce
   membership/permissions, and add cross-tenant integration tests.
3. **First vertical slice:** implement Product or Party end-to-end with a
   service-owned database, migrations, CRUD rules, API contract, and tests.
4. **Financial core:** implement Sales with concurrency-safe numbering,
   idempotency, audit history, and transactional outbox.
5. **Async workflows:** add Inventory and Accounting consumers with duplicate
   delivery handling, retries, dead-letter operations, and reconciliation.
6. **Production operations:** provision managed MySQL, secrets, broker,
   Redis if needed, monitoring, backups/restore tests, and deployment pipeline.
7. **Expand carefully:** add remaining modules and split/scale services based
   on real ownership and operating requirements.

## Production readiness gate

Do not call the backend production-ready until the relevant services have
working business endpoints and automated tests for tenant isolation,
authorization, financial invariants, idempotency, concurrency, migration and
restore behavior, event redelivery, and failure handling. The current repository
does not yet meet this gate.
