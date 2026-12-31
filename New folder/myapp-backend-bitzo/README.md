# MyApp Backend (Node.js microservices + MongoDB)

Vyapar-style layout: npm workspaces, one shared package, each service has `src/{models,controllers,routes}` and its own MongoDB database.

```
 Frontend ──► API Gateway :5000 ──► auth-service      :5001  (OTP + legacy login, sessions)    myapp_auth
   /api/v1        │  rate limit      workspace-service :5002  (workspaces, members, roles)      myapp_workspace
                  │  CORS, token     contact-service   :5003  (parties, ledgers)                 myapp_contact
                  │  check, proxy    catalog-service   :5004  (items, categories, units, stock) myapp_catalog
                  │                  order-service     :5005  (sales, purchases, invoices)      myapp_order
                  │                  payment-service   :5006  (finance, payments, cash/banks)    myapp_payment
                  └────────────────► report-service    :5007  (dashboard, trends, GST summary)
```

Services never share collections. They call each other over HTTP on `/…/internal/*` endpoints protected by `INTERNAL_API_KEY`; the gateway blocks every `/internal` path from outside.

## Layout (Bitzo style)

```text
myapp-backend/
├── gateway/                     # API gateway (port 5000)
│   ├── server.js  package.json  Dockerfile  .env.example  tests/
├── services/
│   └── <name>-service/
│       ├── server.js            # entry point
│       ├── config/              # index.js (name/port/db), validateEnv.js, connections.js
│       ├── controller/          # <name>Controller.js  (validation + handlers)
│       ├── models/              # one Mongoose model per file + index.js
│       ├── routes/              # index.js (public + /internal routers)
│       ├── middlewares/         # isAuthenticated, requireInternal, requireWorkspace, rateLimit
│       ├── services/            # business logic / calls to other services
│       ├── utils/               # helpers (e.g. passwords.js)
│       ├── tests/               # api.test.js (node:test)
│       ├── uploads/  Dockerfile  .dockerignore  .env.example  package.json
├── packages/shared/             # the only shared code: config, errors, db, auth, crud, calc ...
├── scripts/                     # wait-for-services.mjs, smoke-test.mjs
├── docker-compose.yml  .env.example  package.json
```

Unlike Bitzo (which copies helpers into every service), common code lives once in `packages/shared`.

## Run

**Docker**
```bash
cp .env.example .env     # set JWT_SECRET and INTERNAL_API_KEY (openssl rand -hex 32)
docker compose up --build
curl http://localhost:5000/health
```
If host port `5000` is already in use, set `GATEWAY_PORT=5050` in `.env` and use `http://localhost:5050/health`.

**Local (Node 20+, MongoDB on :27017)**
```bash
cp .env.example .env
npm install
npm run dev              # gateway + 7 services
npm test                 # unit tests
npm run smoke            # end-to-end flow against the running stack
```

For local MongoDB, set `MONGO_URI=mongodb://127.0.0.1:27017`. For Atlas, use the complete SRV connection string with its full cluster hostname, and percent-encode reserved characters in credentials (for example, `@` as `%40`). The process environment takes precedence over `.env`; remove any stale `MONGO_URI` override if startup reports an invalid SRV hostname.

## Frontend API (all under `/api/v1`)

| Method | Path | Notes |
| --- | --- | --- |
| POST | /auth/otp/send, /auth/otp/verify | public; verified response includes `accessToken` |
| GET | /auth/session, POST /auth/logout | Bearer token |
| GET/POST/PATCH | /businesses, /businesses/:id | business management; workspace membership is enforced |
| GET/POST/PUT/DELETE | /businesses/:id/terms, /businesses/:id/terms/:termId | business-scoped terms and conditions; create/update/delete requires owner or admin |
| GET/POST/PATCH/DELETE | /parties, /parties/:id | paginated party records; `POST /parties/import`; party ledger at `/:id/ledger` |
| GET/POST/PATCH/DELETE | /items, /items/:id | inventory, categories, units, imports, bulk updates, stock adjustments and ledgers |
| GET/POST/PUT/PATCH/DELETE | /sales/:type, /purchases/:type | paginated documents, conversions and cancellation |
| GET/POST/PATCH/DELETE | /finance/:resource | expenses, payments, accounts, loans, cheques and categories; cash/bank adjustment routes included |
| GET | /reports/dashboard, /reports/sales-trend, /reports/purchase-trend, /reports/gst-summary | business-scoped reports |
| POST | /auth/register, /auth/login | legacy email/password clients remain supported |

Business-scoped requests use the `x-business-id` header (the gateway maps it to the internal workspace identifier). List endpoints return `{ data, pagination }`; the cash summary also includes the current `balance`.

In development, OTPs are returned as `developmentOtp`; if `OTP_EMAIL_USER` and `OTP_EMAIL_PASSWORD` are configured, email OTPs are also sent via Nodemailer. In production, email OTPs require those settings (for Gmail, use an App Password, not your account password). Gmail App Password formatting spaces are removed automatically. The default SMTP server is Gmail on port 465; override it with the `OTP_EMAIL_*` settings for another provider. SMTP hostnames are resolved using `DNS_SERVERS` before connecting, while TLS verification still uses the configured hostname. Phone OTPs still use `OTP_DELIVERY_URL`, which must accept `{ destination, channel, code }`; the raw OTP is never returned by the production API. OTPs expire after five minutes and verification is limited to five attempts.

## Add a service
1. Copy a service folder, rename the package to `@myapp/<name>`, set its port and DB.
2. Add its URL to `packages/shared/src/config.js`, its prefix to `ROUTES` in the gateway.
3. Add it to `docker-compose.yml`, `scripts/wait-for-services.mjs` and the root `dev` scripts.
