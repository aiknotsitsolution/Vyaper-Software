# Daily Engineering Report

**Date:** 21 December 2026

**Project:** MyApp — Frontend and Backend

---

## Delivery Snapshot

| Workstreams | Backend tests | API smoke checks | Frontend |
|:--|:--|:--|:--|
| 6 completed | 23 passed · 0 failed | 20 of 20 passed | Lint and build passed |

## Executive Summary

Today’s delivery focused on improving application reliability and expanding business workflows across the frontend and backend. The work covered MongoDB configuration guidance, safer authentication-session handling, more consistent API validation, sales sizing, estimates and quotations, multi-firm workspaces, and a broad set of firm-specific settings.

The changes combine user-facing workflow improvements with backend validation and regression coverage. Recorded validation results are positive: frontend lint and production build passed, 23 backend tests passed, and all 20 API smoke checks passed. The build reports a non-blocking large-bundle advisory; several external integrations and authenticated browser workflows remain to be verified.

## Key Outcomes

| Area | Outcome |
|:--|:--|
| Reliability | Clearer MongoDB configuration feedback and safer handling of invalid or expired sessions |
| Data validation | Optional party and business-profile fields are handled more consistently |
| Sales workflows | Sale items support size calculations; estimates have a dedicated workflow |
| Business workspaces | Firms can be created, switched, and assigned a default |
| Settings | Preferences are organized by category and saved for the active firm |
| Quality checks | Frontend checks, backend tests, and API smoke checks passed |

## Work Completed

### 1. MongoDB configuration and startup guidance

- Improved MongoDB connection-string validation to identify incomplete SRV hostnames and unescaped reserved characters in credentials, such as `@` (which must be percent-encoded as `%40`).
- Updated the example environment configuration to use a local MongoDB URI and exclude live database or email credentials.
- Clarified Atlas URI formatting and process-environment overrides in the setup documentation.
- Added validation coverage for local and Atlas URIs, encoded credentials, incomplete SRV hostnames, and unencoded `@`.
- This makes common setup mistakes easier to identify and provides a safer starting point for local development without placing live credentials in the example configuration.

**Key files:** [`config.js`](packages/shared/src/config.js), [`config.test.js`](packages/shared/test/config.test.js), [`.env.example`](.env.example), [`README.md`](README.md)

### 2. OTP email and authentication-session handling

- Updated OTP email delivery to use the configured DNS resolver, bound DNS and SMTP operations with timeouts, and preserve the SMTP hostname for TLS/SNI verification when connecting to the resolved IP.
- Improved invalid or expired saved-token handling: the frontend clears the token and shows a sign-in error instead of repeatedly reusing it.
- Added regression coverage for invalid-token handling.
- The bounded network operations help prevent DNS or SMTP connection attempts from waiting indefinitely. Preserving the hostname for TLS/SNI keeps certificate verification associated with the intended SMTP server.
- **Verification note:** SMTP DNS resolution and a TLS greeting succeeded without authentication. A full authenticated email delivery was not performed.

**Key files:** [`otpMailer.js`](services/auth-service/services/otpMailer.js), [`otpMailer.test.js`](services/auth-service/tests/otpMailer.test.js), [`auth.js`](packages/shared/src/auth.js), [`auth.test.js`](packages/shared/test/auth.test.js), [`App.jsx`](../my-app/src/app/App.jsx)

### 3. Party and business-profile API validation

- Blank optional “Balance as of” dates are treated as omitted; supplied dates continue to be validated.
- Business-profile updates now accept a blank optional email, support appropriately sized logo and signature data, and validate and persist `businessType` and `signatureUrl`.
- Added regression coverage for blank dates and business-profile payload validation, including image-size boundaries.
- These changes align backend validation with optional form fields and the image payloads supported by the frontend, while continuing to validate values when they are supplied.

**Key files:** [`contactController.js`](services/contact-service/controller/contactController.js), [`workspaceController.js`](services/workspace-service/controller/workspaceController.js), [`Workspace.js`](services/workspace-service/models/Workspace.js)

### 4. Sales sizing and estimate/quotation workflow

- Added a Size field to sale items. The entered expression is retained separately from its calculated result, displayed in the transaction, and carried into transaction data and previews. Calculation does not evaluate arbitrary code.
- Added a dedicated estimate/quotation page and editor, reusing shared item-entry behavior while providing estimate-specific labels and reference numbers.
- Estimate screens omit sale-only payment fields and retain sharing, preview, history, and save behavior. Rounded totals are saved consistently with the displayed totals.
- The order service accepts `estimate-quotation` while preserving `quotation`; estimates do not change inventory stock.
- Keeping the entered size and calculated result separate preserves both the user's input and the computed value. Reusing shared item-entry behavior keeps the estimate flow aligned with sales while its document labels and payment fields remain distinct.

**Key files:** [`SalesPage.jsx`](../my-app/src/features/sales/SalesPage.jsx), [`EstimateQuotationPage.jsx`](../my-app/src/features/sales/EstimateQuotationPage.jsx), [`documentController.js`](services/order-service/controller/documentController.js), [`documents.test.js`](services/order-service/tests/documents.test.js)

### 5. Multi-firm business workspaces

- Added firm creation and switching, with a maximum of 10 owner firms.
- Associated business profiles and workspace settings with the selected firm.
- Added default-firm selection using account-level membership metadata, with a device-local override.
- The selected firm provides the context for workspace-specific profile and settings data. The default-firm option supports a preferred starting workspace, while the device-local override remains local to that device.

**Key files:** [`AddFirmModal.jsx`](../my-app/src/features/settings/AddFirmModal.jsx), [`SetDefaultFirmModal.jsx`](../my-app/src/features/settings/SetDefaultFirmModal.jsx), [`businessStorage.js`](../my-app/src/features/businesses/businessStorage.js), workspace service controller, model, and routes

### 6. Settings screens and firm-specific preferences

- Added Transaction, Print, Taxes & GST, Transaction Message, Party, Item, Service Reminders, Accounting, and Multi Currency screens.
- **Transactions and documents:** Added transaction controls, print configuration and preview, and editable GST rates and groups.
- **Messages and parties:** Added transaction-message provider and template options, party reminder settings, additional fields, print visibility, and loyalty options.
- **Items and accounting:** Added configurable item attributes, date formats, labels, quantity precision, service-reminder options, and accounting preferences.
- **Currency:** Added base and additional currency preferences, including exchange-rate configuration.
- Settings are saved per active firm. The Item Custom Fields editor supports six fields, enabled and “Show in print” toggles, name validation, and Save/Cancel actions.
- Corrected item checkbox sizing and custom-field alignment.
- The settings screens provide category-specific configuration and previews. Preferences are stored against the active firm; external service actions are not implied by the presence of these controls.

**Key files:** [`SettingsPage.jsx`](../my-app/src/features/settings/SettingsPage.jsx), [`AdditionalSettingsPages.jsx`](../my-app/src/features/settings/AdditionalSettingsPages.jsx), [`TransactionSettings.jsx`](../my-app/src/features/settings/TransactionSettings.jsx), [`PrintSettings.jsx`](../my-app/src/features/settings/PrintSettings.jsx), [`GstSettings.jsx`](../my-app/src/features/settings/GstSettings.jsx), [`useBusinessSettings.js`](../my-app/src/features/settings/useBusinessSettings.js), [`app.css`](../my-app/src/styles/app.css)

## Verification

- **Frontend ESLint:** Passed.
- **Frontend production build:** Passed. Vite reported a non-blocking advisory for a JavaScript bundle larger than 500 KB.
- **Backend tests:** 23 passed; 0 failed.
- **API smoke workflow:** 20 of 20 checks passed.
- **Email connectivity check:** SMTP DNS resolution and TLS greeting succeeded without authentication.

### Passed checks by suite

```mermaid
xychart-beta
    title "Automated validation results"
    x-axis ["Backend tests", "API smoke checks"]
    y-axis "Passed checks" 0 --> 25
    bar [23, 20]
```

## Next Steps and Current Limitations

| Area | Current status | Recommended next step |
|:--|:--|:--|
| Estimate and multi-firm workflows | Authenticated browser verification is outstanding | Test estimate creation and saving; confirm settings behave correctly when switching firms |
| Gmail delivery | DNS resolution and TLS greeting verified; authenticated delivery not tested | Perform an end-to-end email test with valid credentials in an appropriate environment |
| Frontend bundle | Build passes with a non-blocking advisory for a bundle over 500 KB | Assess bundle optimization against production performance requirements |
| External services | WhatsApp, automated reminders, video playback, and live exchange rates are not connected | Integrate and test these services if they are included in the product scope |

Until connected, the related settings screens save preferences and provide local configuration or previews; they do not perform live external actions.
