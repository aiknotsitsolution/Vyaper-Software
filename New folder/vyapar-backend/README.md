# Vyapar ERP – Backend (Node.js microservices + MongoDB)

Backend for the `my-app` React frontend. The existing login (OTP) and "Set Up My Business" screens work
against it (gateway on `:5000`, prefix `/api/v1`).

```
 React app ──► API Gateway :5000 ──► auth-service      :5001  (OTP login, sessions, JWT)      db: vyapar_auth
   /api/v1        │   rate limit      business-service  :5002  (businesses, members, FY)       db: vyapar_business
                  │   CORS, token     party-service     :5003  (customers/suppliers, ledger)   db: vyapar_party
                  │   check, proxy    inventory-service :5004  (items, stock, categories)      db: vyapar_inventory
                  │                   sales-service     :5005  (invoice, estimate, order, ...) db: vyapar_sales
                  │                   purchase-service  :5006  (bill, order, debit note)        db: vyapar_purchase
                  │                   finance-service   :5007  (payments, expenses, bank, ...)  db: vyapar_finance
                  └─────────────────► report-service    :5008  (dashboard, trends, GST)         (no data of its own)
```

Each service owns its own MongoDB database (no shared collections). Services talk to each other over HTTP on
`/…/internal/*` endpoints protected by `INTERNAL_API_KEY`; the gateway blocks every `/internal` path from outside.

## Backend layout

```text
vyapar-backend/
├── services/
│   ├── gateway/src/                 # API gateway, auth checks, routing and health
│   ├── auth-service/src/
│   │   ├── index.js                 # Service entry point
│   │   ├── models/                  # MongoDB models
│   │   ├── providers/               # OTP delivery integrations
│   │   └── routes/                  # HTTP endpoints and request handling
│   ├── business-service/src/
│   ├── party-service/src/
│   ├── inventory-service/src/
│   ├── sales-service/src/
│   ├── purchase-service/src/
│   ├── finance-service/src/
│   │   ├── models/
│   │   ├── routes/
│   │   └── utils/                   # Balance calculations
│   └── report-service/src/
├── packages/shared/src/             # Reusable auth, DB, validation, HTTP, and domain helpers
└── scripts/                         # Stack smoke tests and maintenance scripts
```

Services own their models and data; shared code belongs in `packages/shared`. Keep each service entry point
at `src/index.js`, so it remains independently startable and deployable.

## Run it

### Option A – Docker (everything, one command)
```bash
cp .env.example .env            # then set JWT_SECRET and INTERNAL_API_KEY:  openssl rand -hex 32
docker compose up --build
curl http://localhost:5000/health
```
Set `MONGO_URI` in `.env` to your MongoDB Atlas connection string to use Atlas;
otherwise Docker Compose uses its local MongoDB container.

### Option B – locally with Node 20+
```bash
docker run -d -p 27017:27017 --name mongo mongo:7     # or any MongoDB 6/7/8 you already have
cp .env.example .env
npm install
npm run dev                                           # starts the gateway + all 8 services
# Or: npm run dev:all
```

### Connect the frontend
`npm run dev` in `my-app` proxies `/api/v1` → `http://127.0.0.1:5000`.
For a deployed frontend set `VITE_API_BASE_URL=https://your-api-host/api/v1` and add the site to `CORS_ORIGINS`.

### Verify
```bash
npm test                                   # unit tests (invoice maths)
node scripts/smoke-test.mjs                # 55 end-to-end checks against the running stack
```

## How requests work

* Public: `POST /auth/otp/send`, `POST /auth/otp/verify`. Everything else needs `Authorization: Bearer <accessToken>`.
* Every business-data call also needs the header **`x-business-id: <business id>`** (the id returned by `POST /businesses`;
  the frontend already stores it as `vyapar-active-business-id`). The caller must be a member of that business.
* Errors are `{ "message": "...", "details": [...] }` – the frontend's `apiClient` already shows `message`.
* Lists return `{ data: [...], pagination: { page, limit, total, pages } }` (`?page=&limit=&q=&sort=&from=&to=`).
  Exception: `GET /businesses` returns a plain array because the frontend expects that.
* In development the OTP is returned as `developmentOtp` and printed in the auth-service console.
  In production (`NODE_ENV=production`) you **must** configure SMTP (email OTP) and/or Twilio (SMS OTP).

## API reference (all under `/api/v1`)

| Area | Endpoints |
|---|---|
| Auth | `POST auth/otp/send` `{phone\|email}` · `POST auth/otp/verify` `{phone\|email, otp}` → `{accessToken,user}` · `GET auth/session` · `POST auth/logout` |
| Business | `GET/POST businesses` · `GET/PATCH/DELETE businesses/:id` (create makes you the owner + sets the Apr–Mar financial year) |
| Parties | `parties` CRUD (`?q=`) · `POST parties/import` `{parties:[…]}` · `GET parties/:id/ledger` |
| Items | `items` CRUD · `items/categories` · `items/units` · `POST items/import` · `PATCH items/bulk` · `POST items/:id/adjust` · `GET items/:id/ledger` · `GET items/low-stock` |
| Sales | `sales/{sale-invoice, credit-note, estimate-quotation, proforma-invoice, sale-order, delivery-challan}` CRUD · `POST sales/:type/:id/convert` `{toType}` · `POST sales/:type/:id/cancel` (unpaid documents only) |
| Purchases | `purchases/{purchase-bill, purchase-return-dr-note, purchase-order}` CRUD · `…/:id/convert` |
| Payments | `finance/payment-in`, `finance/payment-out` CRUD (optional `allocations:[{slug,docId,amount}]` to settle invoices/bills) |
| Expenses | `finance/expenses` · `finance/expense-categories` · `finance/payment-types` |
| Banking | `finance/bank-accounts` (returns `currentBalance`) · `…/:id/adjust` · `…/:id/transactions` · `POST finance/bank-accounts/transfer` `{from,to,amount}` (`"cash"` allowed) · `GET finance/cash` · `POST finance/cash/adjust` · `finance/cheques` · `finance/loans` |
| Reports | `reports/dashboard?from=&to=` · `reports/sales-trend` · `reports/purchase-trend` · `reports/gst-summary` |

Invoice/bill body example (totals, tax and round-off are **calculated on the server**):
```json
{ "partyId": "…", "date": "2026-12-17", "paymentMode": "Cash", "advancePaid": 0, "roundOff": true,
  "items": [{ "itemId": "…", "name": "Pen", "qty": 10, "price": 10, "tax": "GST@18%", "discountPct": 0 }] }
```
Line items accept `tax` as the frontend label (`"GST@18%"`) or `taxPct` as a number, and `item` as an alias of `name`.

## How the data stays consistent across services

Party balance, stock and invoice payment status live in different services, so there is no single DB transaction.
Instead every document keeps an `effectsState` (`party`, `stock`, `allocations`) recording which side effects were applied:

* create → save document → apply effects; if a call fails the document is still saved and the response contains a `warning`;
  `POST …/:id/retry-effects` re-runs only what is missing. Nothing is ever applied twice.
* edit → validate first → reverse old effects → save → apply new effects.
* delete → reverse effects first; if that fails the delete is refused.
* party balance: positive = party owes you (To Collect), negative = you owe them (To Pay). Every change is written to the party ledger.
* Bank and cash balances are computed from the records on read, so they cannot drift.

## Security notes

Helmet, CORS allow-list, request size limit, rate limits (gateway + OTP endpoints), hashed OTPs with expiry/attempt
limit/resend cooldown, JWT + server-side sessions (logout revokes the token), per-business membership check on every
request, NoSQL-injection-safe filters, production refuses to start with missing or `change-me` secrets.

## Known limits / next steps

* Only the login and business screens of the frontend call this API today. The other pages still read/write
  `localStorage`; each needs a small API module (like `authApi.js`) that calls the endpoints above.
* Business members: the model supports roles (`owner/admin/staff/viewer`) but there is no invite endpoint yet.
* Payments cannot change amount/party after creation (delete and re-create); only date, note, type and bank can be edited.
* Delivery challan does not move stock (to avoid double deduction when converted to an invoice).
* Cheque status is a register only – it does not post to the bank balance.
* For strict cross-service atomicity at larger scale, replace the HTTP calls with an outbox + message queue (RabbitMQ/Kafka).
