# VyaparMP ERP – Complete Backend Documentation

**Project Name:** VyaparMP ERP  
**Project Type:** Multi-Tenant Business Management & Accounting ERP  
**Backend:** ASP.NET Core Web API (.NET)  
**Architecture:** Domain-Driven Design (DDD) + Clean Architecture  
**Database:** Microsoft SQL Server  
**ORM:** Entity Framework Core  
**Frontend:** React Native (Android)  
**Language:** Hindi + English  
**Business Model:** Multi-Business SaaS

---

# 1. Project Overview

VyaparMP ERP is a complete business management and accounting software designed for Indian businesses.

It supports different types of businesses through one common ERP platform.

Supported businesses:

- Kirana Store
- Grocery Store
- Retail Shop
- Wholesale Business
- Hardware Shop
- Electrical Shop
- Mobile Shop
- Garment Shop
- Medical Retail (subject to applicable regulatory requirements)
- Distribution Business
- Trading Business
- Other Retail and Wholesale Businesses

The system manages the complete business lifecycle, starting from business registration, product management, purchasing, sales, inventory, payments, accounting, GST and financial reporting.

## Main Objective

The objective is to provide one centralized platform where business owners can manage their entire business.

The software must maintain accurate records of:

- Products
- Customers
- Suppliers
- Purchases
- Sales
- Inventory
- Warehouses
- Payments
- Expenses
- Accounting
- GST
- Reports
- Employees
- Business Operations

---

# 2. Technology Stack

| Technology | Purpose |
|---|---|
| ASP.NET Core Web API | Backend |
| C# | Programming Language |
| SQL Server | Relational Database |
| Entity Framework Core | ORM |
| JWT | Authentication |
| Refresh Token | Session Management |
| Redis | Caching |
| Hangfire / Background Worker | Background Jobs |
| Kafka | Event Messaging |
| Serilog | Logging |
| FluentValidation | Request Validation |
| AutoMapper (optional) | Object Mapping |
| Swagger / OpenAPI | API Documentation |
| Docker | Containerization |
| xUnit | Unit Testing |

Architecture should initially be a Modular Monolith. Individual services can be extracted into microservices when the system and operational requirements justify it.

---

# 3. Complete Backend Architecture

The backend follows Domain-Driven Design and Clean Architecture principles.

Each business module has its own responsibility.

VyaparMP-Backend/
│
├── src/
│   │
│   ├── ApiGateway/
│   │   ├── Controllers/
│   │   ├── Middleware/
│   │   ├── Extensions/
│   │   ├── Filters/
│   │   └── Program.cs
│   │
│   ├── BuildingBlocks/
│   │   ├── Common/
│   │   ├── Authentication/
│   │   ├── Authorization/
│   │   ├── Messaging/
│   │   ├── Logging/
│   │   ├── Caching/
│   │   └── Persistence/
│   │
│   ├── Services/
│   │
│   │   ├── AuthService/
│   │   ├── BusinessService/
│   │   ├── UserService/
│   │   ├── RoleService/
│   │   ├── BranchService/
│   │   ├── ProductService/
│   │   ├── CategoryService/
│   │   ├── UnitService/
│   │   ├── BrandService/
│   │   ├── CustomerService/
│   │   ├── SupplierService/
│   │   ├── WarehouseService/
│   │   ├── InventoryService/
│   │   ├── PurchaseService/
│   │   ├── SalesService/
│   │   ├── InvoiceService/
│   │   ├── PaymentService/
│   │   ├── ExpenseService/
│   │   ├── AccountingService/
│   │   ├── GSTService/
│   │   ├── TaxService/
│   │   ├── ReportsService/
│   │   ├── NotificationService/
│   │   ├── SubscriptionService/
│   │   └── AuditService/
│   │
│   └── Shared/
│       ├── Contracts/
│       ├── Events/
│       └── Constants/
│
├── tests/
│   ├── UnitTests/
│   ├── IntegrationTests/
│   └── FunctionalTests/
│
├── database/
│   ├── Migrations/
│   ├── Scripts/
│   └── SeedData/
│
├── docs/
│   ├── Architecture/
│   ├── Database/
│   ├── API/
│   └── Workflows/
│
├── docker/
│
├── .env.example
├── docker-compose.yml
├── README.md
└── VyaparMP.sln


## Standard Service Folder Structure

Every major service should follow this structure:

```text
ProductService/
│
├── ProductService.Domain/
│   ├── Entities/
│   ├── ValueObjects/
│   ├── Enums/
│   ├── Events/
│   ├── Interfaces/
│   └── Exceptions/
│
├── ProductService.Application/
│   ├── Features/
│   │   ├── Products/
│   │   │   ├── Commands/
│   │   │   ├── Queries/
│   │   │   ├── Handlers/
│   │   │   └── Validators/
│   ├── DTOs/
│   ├── Interfaces/
│   └── Mappings/
│
├── ProductService.Infrastructure/
│   ├── Persistence/
│   ├── Configurations/
│   ├── Repositories/
│   └── ExternalServices/
│
└── ProductService.API/
    ├── Controllers/
    ├── Middleware/
    ├── Extensions/
    └── Program.cs
```

The same architecture should be followed across the major business services.

---

# 4. Complete Module Documentation

# MODULE 1 – Authentication & Authorization

**Purpose:** User registration, login, security and access control.

### Features

- User Registration
- Login with Mobile Number
- Email Login
- OTP Verification
- Password Management
- Forgot Password
- JWT Authentication
- Refresh Tokens
- Logout
- Session Management
- Role-Based Access Control
- Permission Management

### User Flow

1. User opens the application.
2. User enters mobile number and password/OTP.
3. Backend validates credentials.
4. Backend verifies the user's business membership.
5. JWT access token and refresh token are issued.
6. User accesses authorized modules.

### Roles

- Super Admin
- Business Owner
- Admin
- Manager
- Accountant
- Salesman
- Purchase Manager
- Inventory Manager
- Cashier

### API Endpoints

```http
POST /api/auth/register
POST /api/auth/login
POST /api/auth/verify-otp
POST /api/auth/refresh-token
POST /api/auth/logout
POST /api/auth/forgot-password
POST /api/auth/reset-password
GET  /api/auth/profile
```

---

# MODULE 2 – Business Management

**Purpose:** Manage business accounts and organization settings.

### Features

- Create Business
- Update Business Profile
- Business Type
- GSTIN Details
- Business Address
- Financial Year
- Currency Settings
- Invoice Settings
- Branch Management
- Business Logo
- Business Preferences

### Flow

1. User registers.
2. User creates a business.
3. Backend generates Business ID and Tenant ID.
4. User configures GST and financial settings.
5. Business Owner creates branches.
6. Business users are assigned permissions.

### API

```http
POST   /api/businesses
GET    /api/businesses/{id}
PUT    /api/businesses/{id}
GET    /api/businesses/{id}/settings
POST   /api/businesses/{id}/branches
GET    /api/businesses/{id}/branches
```

---

# MODULE 3 – User, Roles & Permissions

**Purpose:** Control employee access.

### Features

- Add Employee
- Update Employee
- Delete/Deactivate Employee
- Assign Role
- Assign Permissions
- Branch Access
- Module Access
- Activity Tracking

### Example

A Cashier can:

- Create Sales Invoice
- Receive Customer Payment
- View Allowed Products

A Cashier cannot:

- Delete Posted Purchase Invoices
- Change GST Configuration
- View Restricted Financial Reports

### API

```http
POST   /api/users
GET    /api/users
PUT    /api/users/{id}
DELETE /api/users/{id}
POST   /api/roles
GET    /api/roles
POST   /api/permissions/assign
```

---

# MODULE 4 – Product Management

**Purpose:** Manage all products and services.

### Features

- Product CRUD
- Product Categories
- Subcategories
- Brands
- SKU
- Barcode
- HSN/SAC Codes
- Purchase Price
- Sale Price
- MRP
- Product Images
- Units
- Alternate Units
- GST Rate
- Product Variants
- Batch Management
- Expiry Management
- Serial Number Tracking
- Minimum Stock

### Product Example

```text
Product Name: Tata Salt
Category: Grocery
SKU: SALT001
Unit: KG
Purchase Price: 20
Sale Price: 25
GST Rate: Configured Applicable Rate
Opening Stock: 100
Minimum Stock: 10
```

### API

```http
POST   /api/products
GET    /api/products
GET    /api/products/{id}
PUT    /api/products/{id}
DELETE /api/products/{id}

POST   /api/categories
GET    /api/categories

POST   /api/brands
GET    /api/brands

POST   /api/units
GET    /api/units

GET    /api/products/barcode/{barcode}
```

---

# MODULE 5 – Customer Management

**Purpose:** Manage customers and receivables.

### Features

- Customer Registration
- Customer Profile
- Mobile Number
- GSTIN
- Billing Address
- Shipping Address
- Opening Balance
- Credit Limit
- Payment Terms
- Customer Ledger
- Outstanding Amount
- Customer Transaction History

### Example

Rahul Traders:

```text
Customer Name: Rahul Traders
Credit Limit: 50,000
Outstanding: 20,000
Available Credit: 30,000
```

### API

```http
POST /api/customers
GET  /api/customers
GET  /api/customers/{id}
PUT  /api/customers/{id}
GET  /api/customers/{id}/ledger
GET  /api/customers/{id}/outstanding
```

---

# MODULE 6 – Supplier Management

**Purpose:** Manage suppliers and payables.

### Features

- Supplier Registration
- Supplier GSTIN
- Supplier Address
- Bank Details
- Opening Payable
- Purchase History
- Supplier Ledger
- Outstanding Payments
- Payment Terms

### API

```http
POST /api/suppliers
GET  /api/suppliers
GET  /api/suppliers/{id}
PUT  /api/suppliers/{id}
GET  /api/suppliers/{id}/ledger
GET  /api/suppliers/{id}/outstanding
```

---

# MODULE 7 – Purchase Management

**Purpose:** Manage the complete procurement process.

### Features

1. Purchase Enquiry (optional)
2. Purchase Order
3. Goods Receipt Note (GRN)
4. Purchase Invoice
5. Purchase Return
6. Debit Note
7. Supplier Payment
8. Purchase Reports

### Complete Purchase Flow

```text
Supplier
   |
   v
Purchase Order
   |
   v
Goods Received (GRN)
   |
   v
Quality / Quantity Verification
   |
   v
Purchase Invoice
   |
   v
Inventory Posting
   |
   v
Supplier Payable
   |
   v
Payment Out
   |
   v
Supplier Ledger Updated
```

### Example

Business purchases 100 KG Sugar at ₹40 per KG.

```text
Product: Sugar
Quantity: 100 KG
Rate: ₹40
Taxable Amount: ₹4,000
GST: As Applicable
Total: Calculated Invoice Amount
Paid: ₹2,000
Balance: Remaining Amount
```

### Purchase API

```http
POST /api/purchase/orders
GET  /api/purchase/orders
POST /api/purchase/grn
GET  /api/purchase/grn/{id}
POST /api/purchase/invoices
GET  /api/purchase/invoices
GET  /api/purchase/invoices/{id}
POST /api/purchase/returns
GET  /api/purchase/reports
```

**Business Logic:**

- Purchase Order does not increase stock.
- GRN records received goods.
- Accepted goods update inventory according to the configured posting workflow.
- Purchase Invoice records supplier liability and tax.
- Purchase Return reduces inventory when goods are returned.
- Payment reduces supplier outstanding.

Invoice and GRN must be linked so the same stock cannot be posted twice.

---

# MODULE 8 – Sales Management

**Purpose:** Manage customer sales and billing.

### Features

- Sales Quotation
- Sales Order
- Delivery Challan
- Sales Invoice
- POS Billing
- Sales Return
- Credit Note
- Discounts
- Tax Calculation
- Invoice PDF
- Sales Reports

### Complete Sales Flow

```text
Customer
   |
   v
Quotation
   |
   v
Sales Order
   |
   v
Stock Availability Check
   |
   v
Delivery Challan
   |
   v
Sales Invoice
   |
   v
Inventory Stock Out
   |
   v
Customer Receivable
   |
   v
Payment Receipt
   |
   v
Customer Ledger Updated
```

### Example

```text
Customer: Rahul
Product: Samsung Mobile
Quantity: 2
Rate: 12,000
Taxable Amount: 24,000
GST: Applicable Tax
Paid: 10,000
Remaining: Invoice Total - 10,000
```

### API

```http
POST /api/sales/quotations
POST /api/sales/orders
POST /api/sales/delivery-challans
POST /api/sales/invoices
GET  /api/sales/invoices
GET  /api/sales/invoices/{id}
POST /api/sales/returns
GET  /api/sales/reports
GET  /api/sales/invoices/{id}/pdf
```

**Business Logic:**

- Quotation does not change stock.
- Sales Order reserves stock only if reservation is enabled.
- Delivery records dispatched goods.
- Sales Invoice records revenue and tax.
- Inventory decreases on the configured dispatch/invoice posting event.
- Customer receivable is created for unpaid amounts.
- Sales Return reverses relevant inventory and accounting entries.

---

# MODULE 9 – Inventory Management

**Purpose:** Maintain accurate stock records.

### Features

- Opening Stock
- Stock In
- Stock Out
- Stock Ledger
- Stock Adjustment
- Stock Transfer
- Stock Audit
- Low Stock Alert
- Batch Tracking
- Expiry Tracking
- Serial Number Tracking
- Inventory Valuation
- Stock Reconciliation

### Inventory Flow

```text
Purchase / GRN
      |
      v
Stock Increase
      |
      v
Stock Ledger
      |
      v
Warehouse Stock Balance

Sales / Delivery
      |
      v
Stock Decrease
      |
      v
Stock Ledger
      |
      v
Warehouse Stock Balance
```

### API

```http
GET  /api/inventory/stock
GET  /api/inventory/stock/{productId}
GET  /api/inventory/ledger/{productId}
POST /api/inventory/adjustments
POST /api/inventory/transfers
GET  /api/inventory/low-stock
GET  /api/inventory/valuation
```

**Important:** Every posted stock movement must be traceable. Historical stock movements should not be silently deleted or overwritten.

---

# MODULE 10 – Warehouse Management

**Purpose:** Manage multiple storage locations.

### Features

- Create Warehouse
- Update Warehouse
- Warehouse Address
- Branch Mapping
- Warehouse Stock
- Warehouse Transfers
- Stock Inward
- Stock Outward
- Warehouse Reports

### Example

```text
Bhopal Warehouse: 100 Units
Sironj Warehouse: 50 Units

Transfer: 20 Units

Bhopal: 80 Units
Sironj: 70 Units

Total: 150 Units
```

### API

```http
POST /api/warehouses
GET  /api/warehouses
PUT  /api/warehouses/{id}
GET  /api/warehouses/{id}/stock
POST /api/warehouses/transfers
GET  /api/warehouses/transfers
```

---

# MODULE 11 – Invoice Management

**Purpose:** Manage all business documents and invoice numbering.

### Features

- Sales Invoice
- Purchase Invoice
- Tax Invoice
- Bill of Supply
- Proforma Invoice
- Credit Note
- Debit Note
- Invoice PDF
- Invoice Templates
- Invoice Numbering
- Print
- WhatsApp Sharing

### Invoice Lifecycle

```text
Draft
  |
  v
Validated
  |
  v
Posted
  |
  v
Paid / Partially Paid / Unpaid
  |
  v
Cancelled or Reversed (controlled workflow)
```

Posted invoices should not be directly deleted. Use proper cancellation, credit note or reversal workflows.

---

# MODULE 12 – Payment Management

**Purpose:** Manage cash, bank and digital payments.

### Features

- Payment In
- Payment Out
- Cash Payment
- Bank Payment
- UPI Reference
- Partial Payment
- Multiple Invoice Settlement
- Advance Payment
- Payment Allocation
- Payment Reconciliation
- Refund

### Payment Flow

```text
Customer Payment
       |
       v
Payment In
       |
       v
Payment Allocation
       |
       v
Invoice Outstanding Reduced
       |
       v
Cash / Bank Account Updated
       |
       v
Customer Ledger Updated
```

### API

```http
POST /api/payments/receipt
POST /api/payments/payment-out
GET  /api/payments
GET  /api/payments/{id}
POST /api/payments/{id}/allocate
POST /api/payments/{id}/refund
GET  /api/payments/reconciliation
```

---

# MODULE 13 – Expense Management

**Purpose:** Record all business expenses.

### Features

- Expense Categories
- Rent
- Electricity
- Salary
- Transportation
- Internet
- Maintenance
- Other Expenses
- Expense Attachments
- Payment Mode
- Expense Reports

### Example

```text
Expense: Shop Rent
Amount: 5,000
Payment Mode: Cash
Date: Transaction Date
Category: Rent
```

### API

```http
POST /api/expenses
GET  /api/expenses
GET  /api/expenses/{id}
PUT  /api/expenses/{id}
GET  /api/expenses/reports
```

---

# MODULE 14 – Accounting Management

**Purpose:** Maintain complete financial accounting.

### Features

- Chart of Accounts
- Account Groups
- Journal Entries
- General Ledger
- Trial Balance
- Cash Book
- Bank Book
- Accounts Receivable
- Accounts Payable
- Opening Balances
- Bank Reconciliation
- Profit & Loss
- Balance Sheet
- Cash Flow Statement
- Financial Year Closing

### Double Entry Accounting

Every posted financial transaction must generate balanced debit and credit entries.

Example: Credit Sales of ₹10,000 before GST.

```text
Customer Receivable     Dr.  10,000
     To Sales Account             10,000
```

Example: Customer pays ₹10,000.

```text
Cash / Bank             Dr.  10,000
     To Customer Receivable       10,000
```

### API

```http
GET  /api/accounting/chart-of-accounts
POST /api/accounting/accounts
POST /api/accounting/journals
GET  /api/accounting/ledger
GET  /api/accounting/trial-balance
GET  /api/accounting/profit-loss
GET  /api/accounting/balance-sheet
GET  /api/accounting/cash-flow
```

---

# MODULE 15 – GST & Tax Management

**Purpose:** Manage Indian GST calculations and compliance data.

### Features

- GSTIN Management
- HSN/SAC
- Tax Rates
- CGST
- SGST
- IGST
- Input Tax Credit
- Output Tax
- Reverse Charge (where applicable)
- GST Transactions
- GSTR-1 Data
- GSTR-3B Data
- E-Invoice Integration
- E-Way Bill Integration
- GST Reports

### GST Calculation Example

```text
Taxable Amount: 10,000
CGST 9%: 900
SGST 9%: 900
Invoice Total: 11,800
```

### API

```http
GET  /api/gst/summary
GET  /api/gst/transactions
GET  /api/gst/gstr1
GET  /api/gst/gstr3b
POST /api/gst/e-invoice
POST /api/gst/e-way-bill
GET  /api/gst/reports
```

GST rates, eligibility, place of supply, tax rounding and filing data must follow applicable Indian GST rules. Government integrations require the relevant credentials and approvals.

---

# MODULE 16 – Reports & Analytics

**Purpose:** Provide business owners with complete business performance data.

### Reports

**Sales Reports**
- Daily Sales
- Weekly Sales
- Monthly Sales
- Customer-wise Sales
- Product-wise Sales
- Sales Returns

**Purchase Reports**
- Purchase Summary
- Supplier-wise Purchase
- Product-wise Purchase
- Purchase Returns

**Inventory Reports**
- Stock Summary
- Stock Ledger
- Low Stock
- Warehouse Stock
- Stock Valuation
- Batch and Expiry

**Financial Reports**
- Profit & Loss
- Balance Sheet
- Trial Balance
- Cash Flow
- Cash Book
- Bank Book

**Party Reports**
- Customer Outstanding
- Supplier Outstanding
- Customer Ledger
- Supplier Ledger
- Ageing Reports

**API**

```http
GET /api/reports/dashboard
GET /api/reports/sales
GET /api/reports/purchase
GET /api/reports/inventory
GET /api/reports/expenses
GET /api/reports/profit-loss
GET /api/reports/balance-sheet
GET /api/reports/outstanding
GET /api/reports/gst
```

All reports must support appropriate filters:

- Date Range
- Financial Year
- Branch
- Warehouse
- Customer
- Supplier
- Product
- Category

---

# MODULE 17 – Notification Management

**Purpose:** Send automatic business notifications.

### Features

- Invoice Notifications
- Payment Reminders
- Low Stock Alerts
- Due Payment Alerts
- Purchase Alerts
- Order Notifications
- Subscription Reminders
- Email Notifications
- Push Notifications
- WhatsApp Integration

### Example

If customer payment is overdue, the system can create a payment reminder.

Notifications should run through background jobs or event-driven workers, not block the invoice transaction.

---

# MODULE 18 – Subscription & SaaS Management

**Purpose:** Manage the ERP as a multi-tenant SaaS product.

### Features

- Free Trial
- Monthly Subscription
- Yearly Subscription
- Subscription Plans
- Feature Restrictions
- Business Activation
- Payment Gateway Integration
- Subscription Renewal
- Subscription Expiry
- Billing History

### Example Plans

```text
Starter Plan
Professional Plan
Enterprise Plan
```

Plan limits should be configurable, such as:

- Number of Users
- Number of Invoices
- Number of Branches
- Number of Warehouses
- Available Features

---

# MODULE 19 – Audit & Activity Logs

**Purpose:** Track who performed which operation.

### Features

- User Activity
- Login History
- Invoice History
- Product Changes
- Stock Adjustments
- Payment Changes
- Data Modification History
- Security Events

Example:

```text
User: Admin
Action: Sales Invoice Created
Invoice: INV-2026-001
Date: Transaction Timestamp
Module: Sales
```

Important financial and inventory changes must be auditable.

---

# 5. Complete Business Workflow

This section explains how all modules work together.

## Workflow A – New Business Registration

```text
User Registration
       |
       v
OTP / Login Verification
       |
       v
Create Business
       |
       v
Generate Tenant ID
       |
       v
Business Profile
       |
       v
GST Configuration
       |
       v
Financial Year Setup
       |
       v
Create Branch
       |
       v
Create Warehouse
       |
       v
Add Users and Permissions
       |
       v
Business Dashboard
```

## Workflow B – Product Setup

```text
Create Category
       |
       v
Create Brand
       |
       v
Create Unit
       |
       v
Create Product
       |
       v
Add HSN / GST
       |
       v
Add Purchase Price
       |
       v
Add Sale Price
       |
       v
Opening Stock
       |
       v
Product Ready
```

## Workflow C – Purchase to Inventory

```text
Supplier
   |
   v
Purchase Order
   |
   v
GRN
   |
   v
Goods Verification
   |
   v
Purchase Invoice
   |
   v
Inventory Stock Increase
   |
   v
Supplier Payable
   |
   v
Payment Out
   |
   v
Supplier Outstanding Updated
```

## Workflow D – Sales to Payment

```text
Customer
   |
   v
Quotation
   |
   v
Sales Order
   |
   v
Delivery
   |
   v
Sales Invoice
   |
   v
Stock Decrease
   |
   v
Customer Receivable
   |
   v
Payment In
   |
   v
Customer Outstanding Updated
```

## Workflow E – Expense to Profit & Loss

```text
Create Expense
      |
      v
Select Category
      |
      v
Enter Amount
      |
      v
Select Payment Mode
      |
      v
Save Expense
      |
      v
Accounting Entry
      |
      v
Expense Report
      |
      v
Profit & Loss Updated
```

## Workflow F – End of Month Closing

```text
All Transactions
      |
      v
Verify Purchase
      |
      v
Verify Sales
      |
      v
Verify Stock
      |
      v
Reconcile Payments
      |
      v
Verify GST
      |
      v
Review Journal Entries
      |
      v
Trial Balance
      |
      v
Profit & Loss
      |
      v
Balance Sheet
      |
      v
Financial Review
```

---

# 6. Complete Database Design

The database should be designed around business domains.

## Business Tables

- Businesses
- BusinessSettings
- Branches
- FinancialYears
- BusinessSubscriptions

## Authentication Tables

- Users
- UserBusinessMemberships
- Roles
- Permissions
- RolePermissions
- UserSessions
- RefreshTokens

## Product Tables

- Products
- Categories
- Brands
- Units
- ProductUnits
- ProductVariants
- ProductBarcodes
- ProductTaxes

## Party Tables

- Parties
- PartyAddresses
- PartyContacts
- CustomerDetails
- SupplierDetails
- PartyOpeningBalances

## Purchase Tables

- PurchaseOrders
- PurchaseOrderItems
- GoodsReceipts
- GoodsReceiptItems
- PurchaseInvoices
- PurchaseInvoiceItems
- PurchaseReturns
- PurchaseReturnItems

## Sales Tables

- Quotations
- QuotationItems
- SalesOrders
- SalesOrderItems
- DeliveryChallans
- DeliveryChallanItems
- SalesInvoices
- SalesInvoiceItems
- SalesReturns
- SalesReturnItems

## Inventory Tables

- Warehouses
- StockBalances
- StockMovements
- StockTransfers
- StockTransferItems
- StockAdjustments
- StockAdjustmentItems
- StockBatches
- StockSerialNumbers
- StockReservations

## Payment Tables

- Payments
- PaymentAllocations
- PaymentModes
- BankAccounts
- BankTransactions
- Reconciliations

## Accounting Tables

- ChartOfAccounts
- AccountGroups
- JournalEntries
- JournalLines
- FinancialPeriods
- CostCenters

## GST Tables

- TaxRates
- TaxTransactions
- GSTReturns
- GSTReturnItems
- EInvoiceRecords
- EWayBillRecords

## Expense Tables

- Expenses
- ExpenseCategories
- ExpenseAttachments

## Other Tables

- Notifications
- AuditLogs
- BackgroundJobs
- InvoiceSequences
- Attachments
- SubscriptionPlans
- SubscriptionPayments

All business-owned records must be linked to the appropriate TenantId and, where relevant, BranchId and FinancialYearId.

---

# 7. Database Relationship Rules

Important relationships:

```text
Business
   |
   |---- Branches
   |---- Users / Memberships
   |---- Products
   |---- Parties
   |---- Warehouses
   |---- Sales Invoices
   |---- Purchase Invoices
   |---- Payments
   |---- Journal Entries

Product
   |
   |---- Category
   |---- Brand
   |---- Unit
   |---- Stock Movements
   |---- Purchase Items
   |---- Sales Items

Party
   |
   |---- Customer Details
   |---- Supplier Details
   |---- Sales Invoices
   |---- Purchase Invoices
   |---- Payments
   |---- Ledger Entries

Sales Invoice
   |
   |---- Invoice Items
   |---- Tax Transactions
   |---- Payment Allocations
   |---- Journal Entries

Purchase Invoice
   |
   |---- Purchase Items
   |---- Tax Transactions
   |---- Payment Allocations
   |---- Journal Entries
```

---

# 8. API Standards

All APIs should follow consistent naming and response formats.

### Success Response

```json
{
  "success": true,
  "message": "Sales invoice created successfully",
  "data": {
    "invoiceNumber": "INV-2026-001",
    "totalAmount": 11800,
    "status": "Posted"
  }
}
```

### Error Response

```json
{
  "success": false,
  "message": "Insufficient stock",
  "errors": [
    {
      "field": "quantity",
      "message": "Available stock is less than requested quantity"
    }
  ]
}
```

### API Rules

- REST API conventions
- Proper HTTP status codes
- Request validation
- Pagination
- Search
- Sorting
- Filtering
- Standard error handling
- API versioning
- Authentication
- Authorization
- Rate limiting

API Base URL:

```text
/api/v1/
```

---

# 9. Important Business Logic

These rules are mandatory for reliable ERP operation.

| Operation | Inventory | Accounting |
|---|---|---|
| Purchase Posted | Increase | Purchase/Inventory and Payable |
| Sales Posted | Decrease | Receivable, Revenue, Tax and Cost |
| Purchase Return | Decrease | Supplier liability adjustment |
| Sales Return | Increase if goods accepted | Sales reversal |
| Payment In | No stock change | Cash/Bank increases |
| Payment Out | No stock change | Cash/Bank decreases |
| Expense Posted | No stock change | Expense increases |
| Stock Transfer | Location changes | Usually no P&L effect |
| Stock Adjustment | Increase/Decrease | Adjustment accounting as applicable |

Additional rules:

1. Never allow cross-tenant data access.
2. Posted transactions must not be silently deleted.
3. Stock should never be updated without a stock movement record.
4. Every posted journal entry must have equal debit and credit.
5. Use SQL transactions for critical financial posting.
6. Prevent duplicate requests using idempotency keys.
7. Use row versioning or concurrency controls for simultaneous stock updates.
8. Maintain audit history.
9. Reconcile stock balances with movement history.
10. Prevent duplicate invoice numbering within the applicable business/series/financial year scope.

---

# 10. Security Architecture

The backend must implement:

- JWT Authentication
- Refresh Token Rotation
- Password Hashing
- OTP Verification
- Role-Based Permissions
- Tenant-Level Data Isolation
- API Rate Limiting
- Input Validation
- SQL Injection Protection
- HTTPS
- Secure Secrets Management
- Audit Logging
- Backup and Recovery
- File Upload Validation

Never store plain-text passwords, payment secrets or private API keys in source code.

---

# 11. Background Processing & Integrations

Background jobs can handle:

- Payment Reminders
- Low Stock Notifications
- PDF Generation
- Email Sending
- WhatsApp Messages
- Scheduled Reports
- Subscription Expiry Notifications

Recommended integrations:

- Redis: Cache and distributed coordination.
- Hangfire: Scheduled and recurring jobs.
- Kafka: Domain event streaming when required.
- Firebase Cloud Messaging: Push Notifications.
- Payment Gateway: Online Subscription and Business Payments.
- WhatsApp Business API: Invoice Sharing and Reminders.
- GST/E-Invoice Providers: Government-compliant tax integrations.

Use an Outbox Pattern for reliable publishing of business events.

---

# 12. Frontend Integration

The frontend is developed using React Native.

Main screens:

```text
Authentication
   |
   v
Business Selection
   |
   v
Dashboard
   |
   |---- Products
   |---- Customers
   |---- Suppliers
   |---- Purchase
   |---- Sales
   |---- Inventory
   |---- Warehouse
   |---- Payments
   |---- Expenses
   |---- Accounting
   |---- GST
   |---- Reports
   |---- Settings
```

Frontend communicates with backend through authenticated REST APIs.

The backend remains the source of truth for stock, tax calculations, invoice posting, permissions and financial balances.

---

# 13. Dashboard Requirements

Business Owner Dashboard should show:

- Today's Sales
- Today's Purchase
- Total Receivables
- Total Payables
- Total Expenses
- Gross Profit
- Net Profit
- Current Stock Value
- Low Stock Products
- Recent Transactions
- Top Selling Products
- Monthly Sales Chart
- Monthly Purchase Chart

Dashboard data must respect the selected business, branch and financial period.

---

# 14. Testing Strategy

## Unit Tests

Test individual business rules:

- GST Calculation
- Invoice Total Calculation
- Stock Calculation
- Payment Allocation
- Credit Limit
- Journal Balancing

## Integration Tests

Test complete flows:

- Business Registration
- Product Creation
- Purchase to Stock
- Sales to Stock
- Payment to Ledger
- Expense to Accounting
- GST Transaction Posting

## Functional Tests

Test complete user workflows through APIs.

## Critical Scenarios

- Duplicate invoice request
- Insufficient stock
- Partial payment
- Multiple invoice payment allocation
- Sales return
- Purchase return
- Concurrent sales
- Cancelled invoice
- Tenant data isolation
- Financial year closing

---

# 15. Development Phases

| Phase | Modules |
|---|---|
| Phase 1 | Authentication, Business, Users, Roles |
| Phase 2 | Product, Category, Units, Parties |
| Phase 3 | Purchase, GRN, Purchase Returns |
| Phase 4 | Sales, POS, Invoice, Sales Returns |
| Phase 5 | Inventory, Warehouse, Stock |
| Phase 6 | Payments, Expenses |
| Phase 7 | Accounting, GST |
| Phase 8 | Reports, Dashboard |
| Phase 9 | Notifications, SaaS Subscription |
| Phase 10 | Security, Optimization, Production Deployment |

---

# 16. Local Development Setup

### Requirements

- Windows 11
- .NET SDK
- SQL Server
- SQL Server Management Studio
- Visual Studio / VS Code
- Git
- Docker Desktop (optional)

### Clone Repository

```bash
git clone YOUR_REPOSITORY_URL
cd VyaparMP-Backend
```

### Configure Database

Update connection strings through secure development configuration or environment variables.

Example:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost;Database=VyaparMPDb;Trusted_Connection=True;TrustServerCertificate=True;"
  }
}
```

Do not commit production credentials.

### Install Dependencies

```bash
dotnet restore
```

### Database Migration

```bash
dotnet ef migrations add InitialCreate
dotnet ef database update
```

### Run Backend

```bash
dotnet run
```

### Test API

Open Swagger:

```text
https://localhost:7001/swagger
```

Use the actual URL and port configured by the project.

---

# 17. Production Deployment

Before production deployment:

- Configure production SQL Server.
- Enable HTTPS.
- Configure environment variables.
- Configure database backups.
- Configure Redis.
- Configure background jobs.
- Configure logging and monitoring.
- Configure file storage.
- Configure payment and notification providers.
- Run database migrations safely.
- Perform load and security testing.
- Configure automated deployment.

Never expose SQL Server, Redis or internal service credentials publicly.

---

# 18. Final System Workflow

The complete ERP works as follows:

```text
                    BUSINESS OWNER
                          |
                          v
                   BUSINESS SETUP
                          |
                          v
                   MASTER MANAGEMENT
                          |
             +------------+------------+
             |                         |
             v                         v
        PURCHASE                    SALES
             |                         |
             v                         v
        GOODS RECEIPT              CUSTOMER ORDER
             |                         |
             v                         v
       PURCHASE INVOICE            SALES INVOICE
             |                         |
             v                         v
        STOCK INCREASE             STOCK DECREASE
             |                         |
             +------------+------------+
                          |
                          v
                   INVENTORY SYSTEM
                          |
                          v
                   PAYMENT SYSTEM
                          |
                          v
                  ACCOUNTING SYSTEM
                          |
                          v
                     GST SYSTEM
                          |
                          v
                   REPORTS SYSTEM
                          |
                          v
                   BUSINESS ANALYTICS
```

# 19. Project Completion Criteria

The backend will be considered production-ready only when:

- All required modules are implemented.
- All APIs are tested.
- Database relationships are verified.
- Purchase and Sales workflows work correctly.
- Inventory balances remain accurate.
- Payment allocation works correctly.
- Accounting entries remain balanced.
- GST calculations are validated.
- Reports reconcile with transaction records.
- Tenant data isolation is tested.
- Audit logs work correctly.
- Backup and recovery are tested.
- Security and performance testing is completed.
- React Native frontend integration is verified.

---

# 20. Important Development Principle

VyaparMP ERP must be developed as a business-first software.

Every module should have three clearly defined parts:

1. **Frontend:** What the user sees and enters.
2. **Backend:** What business logic runs after the user performs an action.
3. **Database:** What records are created, updated and connected.

Example:

When a user creates a Sales Invoice:

- Frontend collects customer, product and quantity.
- Backend validates product, stock, price and GST.
- Database stores the invoice and invoice items.
- Inventory records stock-out movement.
- Accounting creates journal entries.
- Payment module records any received amount.
- Reports reflect the posted transaction.

**The ultimate goal is to build a complete, secure, scalable and production-ready Indian Business ERP that can support different business types from a single platform.**