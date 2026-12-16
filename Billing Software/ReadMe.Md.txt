# VyaparMP ERP – Backend

## Implementation Status

The VyaparMP backend is being implemented service-by-service. The **Auth API**
provides development OTP send, verification, session, health, and logout
endpoints. OTP challenges and sessions are persisted in the configured MySQL
database. Startup applies the additive baseline schema in
`database/migrations/001_initial_modules.sql`; the remaining business APIs are
still scaffolds and their tables do not imply that their endpoints are implemented.

The React frontend can authenticate through the API gateway. Production delivery
requires a real SMS/email provider, persistent user and membership management,
refresh-token rotation, password authentication if needed, and production-grade
session handling.

## Development Authentication API

```http
POST /api/v1/auth/otp/send
POST /api/v1/auth/otp/verify
GET  /api/v1/auth/session
POST /api/v1/auth/logout
GET  /api/v1/auth/health
```

Example send request:

```json
{
  "phone": "+919876543210",
  "email": null
}
```

Example verify request:

```json
{
  "phone": "+919876543210",
  "email": null,
  "otp": "123456"
}
```

Development OTPs expire after 5 minutes, resend is limited to once per 60 seconds,
and verification permits five attempts. The development send response includes
`developmentOtp`; production responses must omit it.

> Production target and current implementation status: [Backend Architecture](docs/backend-architecture.md).
> The architecture described here is a target design; it is not a claim that
> the backend is already production-ready.

## 1. Project Overview

VyaparMP ERP Backend is a multi-tenant business management platform developed using ASP.NET Core Web API and MySQL.

The system provides billing, GST calculations, inventory, purchases, sales, accounting, payments, reports and business management.

Architecture: Microservices.

Database: MySQL. The current initial deployment uses one database with module-owned tables.

Deployment: Docker-based services.

## 2. Technology Stack

| Technology | Purpose |
|---|---|
| ASP.NET Core .NET 10 LTS | Backend APIs |
| C# | Programming language |
| MySQL | Primary database |
| Entity Framework Core | ORM |
| YARP | API Gateway |
| Redis | Caching |
| RabbitMQ | Event messaging |
| JWT | Authentication |
| FluentValidation | Request validation |
| Serilog | Logging |
| Swagger | API documentation |
| Docker | Containerization |
| xUnit | Unit testing |
| Testcontainers | Integration testing |

## 3. Microservices Architecture

```text
                   MOBILE APP
                       |
                   ADMIN PANEL
                       |
                       v
                  API GATEWAY
                     (YARP)
                       |
       +---------------+----------------+
       |               |                |
       v               v                v
 Auth Service    Business Service   User Service
       |               |                |
       +---------------+----------------+
                       |
       +---------------+----------------+
       |               |                |
       v               v                v
 Product Service  Inventory Service  Party Service
       |               |                |
       +---------------+----------------+
                       |
       +---------------+----------------+
       |               |                |
       v               v                v
 Sales Service    Purchase Service  Billing Service
       |               |                |
       +---------------+----------------+
                       |
       +---------------+----------------+
       |               |                |
       v               v                v
 Accounting       Payment Service   Expense Service
 Service
       |
       v
 Report Service
       |
       v
 Notification Service
```

Each service owns its database schema or database. Cross-service operations use APIs and asynchronous events rather than directly accessing another service's tables.

## 4. Backend Folder Structure

```text
VyaparMP-Backend/
│
├── src/
│   │
│   ├── ApiGateway/
│   │   ├── Routes/
│   │   ├── Middleware/
│   │   ├── Configuration/
│   │   └── Program.cs
│   │
│   ├── Services/
│   │   │
│   │   ├── AuthService/
│   │   │   ├── Auth.API/
│   │   │   ├── Auth.Application/
│   │   │   ├── Auth.Domain/
│   │   │   └── Auth.Infrastructure/
│   │   │
│   │   ├── BusinessService/
│   │   ├── UserService/
│   │   ├── ProductService/
│   │   ├── InventoryService/
│   │   ├── PartyService/
│   │   ├── SalesService/
│   │   ├── PurchaseService/
│   │   ├── BillingService/
│   │   ├── AccountingService/
│   │   ├── PaymentService/
│   │   ├── ExpenseService/
│   │   ├── ReportService/
│   │   └── NotificationService/
│   │
│   ├── BuildingBlocks/
│   │   ├── Common/
│   │   ├── Authentication/
│   │   ├── Authorization/
│   │   ├── Messaging/
│   │   ├── Observability/
│   │   ├── Exceptions/
│   │   └── Contracts/
│   │
│   └── Shared/
│       ├── Constants/
│       ├── Enums/
│       └── DTOs/
│
├── database/
│   ├── scripts/
│   ├── migrations/
│   ├── seed/
│   └── stored-procedures/
│
├── tests/
│   ├── UnitTests/
│   ├── IntegrationTests/
│   ├── ContractTests/
│   └── EndToEndTests/
│
├── infrastructure/
│   ├── docker/
│   ├── sqlserver/
│   ├── redis/
│   ├── rabbitmq/
│   └── monitoring/
│
├── docs/
│   ├── architecture/
│   ├── api/
│   ├── database/
│   └── deployment/
│
├── docker-compose.yml
├── .env.example
├── Directory.Build.props
└── README.md
```

Every service should follow:

```text
ProductService/
│
├── Product.API/
│   ├── Controllers/
│   ├── Middleware/
│   └── Program.cs
│
├── Product.Application/
│   ├── Commands/
│   ├── Queries/
│   ├── DTOs/
│   ├── Validators/
│   └── Interfaces/
│
├── Product.Domain/
│   ├── Entities/
│   ├── Enums/
│   ├── Events/
│   └── Interfaces/
│
└── Product.Infrastructure/
    ├── Persistence/
    ├── Repositories/
    ├── Messaging/
    └── Configurations/
```

## 5. Core Database Modules

### Authentication Database
- Users
- Roles
- Permissions
- UserRoles
- RefreshTokens
- LoginHistory

### Business Database
- Businesses
- BusinessSettings
- Branches
- FinancialYears
- Subscriptions

### Product Database
- Products
- Categories
- Units
- ProductVariants
- TaxRates
- Barcodes

### Inventory Database
- Warehouses
- StockTransactions
- StockBalances
- StockAdjustments
- StockTransfers
- StockBatches

### Party Database
- Customers
- Suppliers
- PartyAddresses
- PartyContacts
- OpeningBalances

### Sales Database
- SalesInvoices
- SalesInvoiceItems
- SalesReturns
- Quotations
- DeliveryChallans

### Purchase Database
- PurchaseInvoices
- PurchaseInvoiceItems
- PurchaseReturns

### Accounting Database
- Accounts
- Ledgers
- JournalEntries
- JournalEntryLines
- CashTransactions
- BankTransactions

### Payment Database
- Payments
- PaymentMethods
- PaymentAllocations
- PaymentGatewayTransactions

### Expense Database
- Expenses
- ExpenseCategories

## 6. Important Business Rules

### Multi-Tenancy

Every business-owned record must include:

```text
BusinessId
CreatedAt
UpdatedAt
CreatedBy
UpdatedBy
```

Branch-specific records should also include BranchId where applicable.

Users must not access another business's data.

### GST Billing

Support:
- GST invoices
- Non-GST invoices
- CGST
- SGST
- IGST
- Item-level GST
- Inclusive tax
- Exclusive tax
- Discounts
- HSN/SAC
- Credit notes
- Debit notes

Use decimal types for all financial calculations.

GST rules must be configurable and validated against applicable Indian tax requirements.

### Inventory

- Stock increases on purchase.
- Stock decreases on sales.
- Sales returns increase stock when physically received and accepted.
- Purchase returns decrease stock.
- Stock adjustments require authorization.
- Maintain an immutable stock transaction history.

### Accounting

Use double-entry accounting.

Every posted accounting transaction must have equal debit and credit totals.

Posted journal entries must not be silently edited or deleted. Use reversal entries.

### Invoice Numbering

Invoice numbers must be unique within the applicable business and financial year.

Use database transactions and concurrency-safe number generation.

## 7. API Endpoints

Base URL:

```text
https://api.yourdomain.com/api/v1
```

Authentication:

```http
POST /auth/register
POST /auth/login
POST /auth/refresh
POST /auth/logout
POST /auth/forgot-password
```

Business:

```http
POST /businesses
GET /businesses
GET /businesses/{id}
PUT /businesses/{id}
```

Products:

```http
POST /products
GET /products
GET /products/{id}
PUT /products/{id}
DELETE /products/{id}
```

Inventory:

```http
GET /inventory/stock
GET /inventory/transactions
POST /inventory/adjustments
POST /inventory/transfers
```

Sales:

```http
POST /sales/invoices
GET /sales/invoices
GET /sales/invoices/{id}
POST /sales/invoices/{id}/cancel
POST /sales/returns
```

Purchases:

```http
POST /purchases/invoices
GET /purchases/invoices
POST /purchases/returns
```

Payments:

```http
POST /payments
GET /payments
GET /payments/outstanding
```

Reports:

```http
GET /reports/sales
GET /reports/purchases
GET /reports/profit-loss
GET /reports/balance-sheet
GET /reports/stock
GET /reports/gst-summary
```

All endpoints require appropriate authentication, tenant isolation and authorization.

## 8. Installation Requirements

Install:

- .NET 10 SDK
- MySQL
- MySQL Workbench
- Docker Desktop
- Redis
- RabbitMQ
- Visual Studio 2022 or VS Code

## 9. Configuration

Configure the shared database connection with .NET User Secrets (recommended for local development) or the `ConnectionStrings__VyaparDatabase` environment variable. Do not put database credentials in source files:

```powershell
dotnet user-secrets set "ConnectionStrings:VyaparDatabase" "Server=<host>;Database=<database>;Uid=<user>;Pwd=<password>;SslMode=Preferred;" --project "src/Services/AuthService/Auth.API/Auth.API.csproj"
```

The database itself must already exist and the configured user must be allowed to create tables. On Auth API startup, the versioned schema migration creates missing tables without deleting or overwriting existing rows.

Production secrets must be stored in a secure secrets manager, not committed to Git.

## 10. Run Backend

Restore dependencies:

```bash
dotnet restore
```

Build:

```bash
dotnet build
```

Run migrations using the appropriate service DbContext:

```bash
dotnet ef database update \
  --project src/Services/ProductService/Product.Infrastructure \
  --startup-project src/Services/ProductService/Product.API
```

Run all development API services and the API Gateway together:

```bash
npm run dev:all
```

The runner starts services sequentially and waits for each health endpoint.
Already-healthy services are left running; the command exits when everything is
already healthy. Most non-Auth APIs currently expose scaffold health and
WeatherForecast endpoints only; their business workflows are not implemented.

Run an individual API directly:

```bash
dotnet run --project src/Services/AuthService/Auth.API --launch-profile http
dotnet run --project src/ApiGateway --launch-profile http
```

Run infrastructure:

```bash
docker compose up -d
```

## 11. Testing

```bash
dotnet test
```

Test:
- Authentication
- Business isolation
- Role permissions
- GST calculations
- Invoice numbering
- Inventory updates
- Payment allocations
- Accounting debit/credit balance
- Reports
- API integration

## 12. Production Requirements

- HTTPS everywhere
- JWT access and refresh token rotation
- Role and permission-based access
- Tenant isolation
- Rate limiting
- Input validation
- SQL injection protection
- Audit logging
- Database backups
- Database migration strategy
- Health checks
- Structured logging
- Distributed tracing
- Message retry and dead-letter queues
- Idempotent payment processing
- Transactional outbox for reliable event publishing
- CI/CD pipeline
- Monitoring and alerting
- Disaster recovery

## 13. Important Development Rules

1. Each microservice owns its data.
2. No direct cross-service database access.
3. All financial calculations use decimal.
4. Every business record is tenant-isolated.
5. Financial transactions must be auditable.
6. All APIs must have request validation.
7. All critical business operations must have automated tests.
8. No dummy success responses in production.
9. Payment gateway webhooks must be signature-verified.
10. GST and statutory compliance must be independently verified before production.

## 14. Project Status

This README defines the intended architecture and development scope. It does not mean the services, database, integrations or deployment have already been implemented or tested.



