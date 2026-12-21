# Daily Development Report — 21 December 2026

## Summary

Today's work covered local MongoDB startup guidance, sales sizing, estimates/quotations, multi-firm support, and a broad set of firm-specific Settings screens. Settings values are saved against the active business workspace. Frontend lint and production builds passed; the build continues to show a non-blocking large-chunk advisory.

## 1. MongoDB startup and configuration

- **Problem:** Startup failed with `querySrv ENOTFOUND _mongodb._tcp.1234` when the configured MongoDB SRV address was incomplete or credentials contained an unescaped `@`.
- **Change:** MongoDB URI validation now rejects incomplete SRV hostnames and reports when reserved credential characters need percent-encoding (for example, `@` as `%40`). The example environment file now uses a local MongoDB URI and contains no live database or email credentials. README instructions clarify Atlas URI formatting and stale process-environment overrides.
- **Files:** [`config.js`](packages/shared/src/config.js), [`config.test.js`](packages/shared/test/config.test.js), [`.env.example`](.env.example), [`README.md`](README.md).
- **Verification:** Added validation tests for valid local/Atlas URIs, encoded credentials, incomplete SRV hostnames, and unencoded `@`.

## 2. OTP email and authentication-session handling

- OTP email delivery uses the configured DNS resolver with bounded DNS/SMTP timeouts, connects to the resolved IP, and retains the SMTP hostname for TLS/SNI verification.
- Expired or invalid saved tokens are rejected safely. The frontend clears the invalid token and presents a sign-in error rather than repeatedly reusing it.
- **Files:** [`otpMailer.js`](services/auth-service/services/otpMailer.js), [`otpMailer.test.js`](services/auth-service/tests/otpMailer.test.js), [`auth.js`](packages/shared/src/auth.js), [`auth.test.js`](packages/shared/test/auth.test.js), [`App.jsx`](../my-app/src/app/App.jsx).
- **Verification/limitation:** SMTP DNS resolution and TLS greeting succeeded; authenticated Gmail delivery was not performed. Invalid-token handling has a regression test.

## 3. Party and business-profile API validation

- Blank optional “Balance as of” dates are treated as not supplied, while actual date values remain validated.
- Business profile updates now accept blank optional email, support appropriately sized logo/signature data, and validate/persist `businessType` and `signatureUrl`.
- **Files:** [`contactController.js`](services/contact-service/controller/contactController.js), [`workspaceController.js`](services/workspace-service/controller/workspaceController.js), [`Workspace.js`](services/workspace-service/models/Workspace.js), related service API tests.
- **Verification:** Regression coverage includes blank party dates and business-profile payload/image-size validation.

## 4. Sales size and calculation

- Added a Size field to sale items, with the original size expression retained separately from its calculated result (for example, `16 * 16` and `256`).
- The result is displayed in its own column and carried through transaction data/preview. The size calculation avoids evaluating arbitrary code.
- Improved the related dropdown styling.
- **Files:** [`SalesPage.jsx`](../my-app/src/features/sales/SalesPage.jsx), [`app.css`](../my-app/src/styles/app.css).

## 5. Estimate and quotation workflow

- Added a dedicated estimate/quotation page and editor while reusing shared item-entry behavior.
- Estimate screens use estimate-specific labels and reference numbers, omit sale-only payment fields, and retain sharing, preview, history, and save behavior.
- Rounded totals are saved consistently with the displayed totals.
- The order service accepts `estimate-quotation` while preserving `quotation`; estimates do not change inventory stock.
- **Files:** [`EstimateQuotationPage.jsx`](../my-app/src/features/sales/EstimateQuotationPage.jsx), [`App.jsx`](../my-app/src/app/App.jsx), [`SalesPage.jsx`](../my-app/src/features/sales/SalesPage.jsx), [`documentController.js`](services/order-service/controller/documentController.js), [`documents.test.js`](services/order-service/tests/documents.test.js).

## 6. Multi-firm business workspaces

- Added firm creation and switching, with a maximum of 10 owner firms.
- Business profile and workspace settings are associated with the selected firm.
- Added default-firm selection with account-level membership metadata and a device-local override.
- **Files:** [`AddFirmModal.jsx`](../my-app/src/features/settings/AddFirmModal.jsx), [`SetDefaultFirmModal.jsx`](../my-app/src/features/settings/SetDefaultFirmModal.jsx), [`businessStorage.js`](../my-app/src/features/businesses/businessStorage.js), workspace service controller/model/routes, [`SettingsPage.jsx`](../my-app/src/features/settings/SettingsPage.jsx).

## 7. Settings screens and firm-specific persistence

- Added Transaction, Print, Taxes & GST, Transaction Message, Party, Item, Service Reminders, Accounting, and Multi Currency screens under one Settings sidebar.
- Transaction and Print settings include transaction controls and a print configuration/preview. GST settings support editable tax rates and groups.
- Transaction Message includes provider selection, recipient/content options, transaction-type choices, editable templates, and a preview.
- Party settings include payment reminder options/messages, additional fields, print visibility, and loyalty settings.
- Item settings include configurable item attributes, date formats, labels, quantity precision, and a responsive layout.
- Service Reminders and Accounting include configurable options. Multi Currency supports a base currency, additional currencies, and exchange-rate preferences.
- Settings are autosaved per active firm. The Item Custom Fields editor now provides six fields, enabled and “Show in print” toggles, name validation, and Save/Cancel actions.
- Follow-up UI fixes corrected oversized item checkboxes and custom-field alignment.
- **Files:** [`SettingsPage.jsx`](../my-app/src/features/settings/SettingsPage.jsx), [`AdditionalSettingsPages.jsx`](../my-app/src/features/settings/AdditionalSettingsPages.jsx), [`TransactionSettings.jsx`](../my-app/src/features/settings/TransactionSettings.jsx), [`PrintSettings.jsx`](../my-app/src/features/settings/PrintSettings.jsx), [`GstSettings.jsx`](../my-app/src/features/settings/GstSettings.jsx), [`useBusinessSettings.js`](../my-app/src/features/settings/useBusinessSettings.js), [`app.css`](../my-app/src/styles/app.css).
- **Integration limits:** WhatsApp delivery, automated reminder sending, video playback, and live exchange-rate fetching are not connected to external services; the screens currently save preferences and provide local configuration/previews.

## 8. Validation and follow-up

- Frontend ESLint: **passed**.
- Frontend production build: **passed**. Vite reports a non-blocking chunk-size advisory for a JavaScript bundle over 500 KB.
- Backend tests: **23 passed, 0 failed**; API smoke workflow: **20/20 checks passed**.
- Manual authenticated browser verification remains outstanding for end-to-end email delivery, estimate creation/saving, and settings behavior across firms.
