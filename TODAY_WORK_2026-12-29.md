# Today's Work Report

**Date:** 29 December 2026

## Summary

- Completed Add Sale / Estimate / Expense form fixes.
- Added editable and unique invoice/estimate/expense numbers.
- Added DD/MM/YYYY date entry and validation.
- Added company/business selection to sale, estimate, and expense forms.
- Added bank account creation, selection, invoice preview/PDF display, and saved invoice bank details.
- Added Razorpay Checkout server order/signature verification flow.
- Fixed duplicate `/api/v1/auth/session` requests caused by React StrictMode.
- Verified frontend build and related backend tests.

## Add Sale Page

- [x] Invoice Number is manually editable.
- [x] Duplicate invoice numbers are rejected by the backend.
- [x] MongoDB unique index protects invoice numbers per workspace/type.
- [x] Invoice Date uses DD/MM/YYYY display/entry.
- [x] Invalid dates are blocked on save.
- [x] Existing company/business dropdown added.
- [x] Company switch reloads the page with the selected business.
- [x] Payment Bank Details card added on the left side.
- [x] Add Bank Account button opens the bank account form.
- [x] Account holder, bank name, account number, IFSC, and UPI ID are displayed.
- [x] Selected bank account details appear in invoice preview/PDF bottom section.
- [x] Selected bank details are saved with the invoice document.
- [x] Future invoice preview/PDF loads saved bank details.
- [x] Manual UPI/Bank Transfer payments use the selected bank account for accounting.

## Estimate / Quotation

- [x] Estimate/Reference Number is manually editable.
- [x] Duplicate estimate numbers are rejected by the backend.
- [x] Estimate Date uses DD/MM/YYYY.
- [x] Invalid date is blocked on save.
- [x] Existing company/business dropdown added.
- [x] Payment Bank Details card added.
- [x] Add Bank Account flow works on estimate route.
- [x] Selected bank details appear in estimate preview/PDF.
- [x] Selected bank details are saved with estimate document.
- [x] Estimate payment controls remain hidden because estimates are non-payment documents.

## Expenses

- [x] Expense No. is manually editable.
- [x] Duplicate expense numbers are rejected by the backend.
- [x] Expense number unique index added for `resource = expenses`.
- [x] Expense Date uses DD/MM/YYYY.
- [x] Invalid date is blocked on save.
- [x] Company dropdown added at the top-right of the Expense heading.
- [x] Company avatar/initial added beside the company dropdown.
- [x] Existing company/business options are available.
- [x] Company switch reloads the expense form with the selected business.
- [x] Left-side Payment Bank Details card added.
- [x] Add Bank Account button opens bank account modal.
- [x] Account display name, bank name, account number, IFSC, UPI ID, and account holder can be filled.
- [x] Saved account becomes selected automatically.
- [x] Selected account is used for non-cash expense payment accounting.
- [x] Expense form and table scrollbars are hidden.
- [x] Table horizontal scroll remains functional.
- [x] Company/bank dropdown cards use full clear width.

## Razorpay Checkout

- [x] Razorpay order creation endpoint added to payment service.
- [x] Razorpay Checkout script loader added.
- [x] Add Sale payment type includes Razorpay.
- [x] Razorpay Checkout opens from sale save flow.
- [x] Checkout payment signature verification added.
- [x] Verified payment creates server-side `payment-in`.
- [x] Verified payment allocation updates the sale invoice balance.
- [x] Duplicate payment verification is prevented by gateway payment ID check.
- [x] Razorpay keys are read from backend environment variables.
- [x] Docker Compose passes Razorpay key variables to payment service.

## Authentication Session Request Fix

- [x] Added in-memory session request dedupe by access token.
- [x] React StrictMode cleanup no longer creates a second `/api/v1/auth/session` network request.
- [x] Shared session request continues after the first StrictMode cleanup abort.
- [x] Second StrictMode effect setup reuses the existing session request.
- [x] Referrer policy `strict-origin-when-cross-origin` is browser-standard and not the duplicate-request cause.

## Validation

- [x] Frontend `npm run build` passed.
- [x] Order service tests: 5/5 passed.
- [x] Payment service tests: 2/2 passed.
- [x] Backend syntax checks passed.
- [x] Session dedupe build passed.
- [x] Razorpay server syntax checks passed.

## Pending / Blockers

- [ ] Actual Razorpay browser Checkout test requires valid Test API keys in root backend `.env`.
- [ ] Root `.env` check previously showed Razorpay key lines absent.
- [ ] Live Razorpay payment requires Razorpay KYC/activation and Live keys.
- [ ] Razorpay settlement bank account selection is not manual; Razorpay settles to the registered Razorpay business bank account.
- [ ] Browser network check should confirm `/api/v1/auth/session` is hit once after reload.

## End-of-Day Notes

- Main focus was invoice/estimate/expense form behavior, unique numbers, date format, company selection, bank details, and duplicate session request prevention.
- Razorpay Checkout code is implemented, but actual browser payment test remains blocked until valid Test keys are present.
