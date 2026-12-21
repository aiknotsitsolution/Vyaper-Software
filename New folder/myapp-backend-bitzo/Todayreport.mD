# Daily Development Report — 19 December 2026

## 1. OTP email delivery and SMTP DNS

- **Problem:** OTP email requests were failing or timing out while Nodemailer resolved the SMTP hostname.
- **Cause:** Nodemailer's hostname lookup did not reliably use the configured DNS servers.
- **Change:** The mailer now resolves the SMTP hostname with the configured DNS resolver, connects to the resolved IP, and keeps the original hostname for TLS/SNI certificate verification. DNS and SMTP operations have bounded timeouts.
- **Files:** [`otpMailer.js`](services/auth-service/services/otpMailer.js), [`otpMailer.test.js`](services/auth-service/tests/otpMailer.test.js), [`README.md`](README.md).
- **Verification:** DNS resolution and a TLS greeting with Gmail succeeded without authentication. A real authenticated email was not sent, so end-to-end Gmail delivery remains unverified.

## 2. Party creation returning HTTP 400

- **Problem:** Saving a party without a “Balance as of” date returned 400.
- **Cause:** The form sent an empty date string, but the backend treated it as a date and rejected it.
- **Change:** The optional date field now uses the shared blank-safe date validator, so blank means “not supplied”; real dates remain validated.
- **Files:** [`contactController.js`](services/contact-service/controller/contactController.js), [`api.test.js`](services/contact-service/tests/api.test.js).
- **Verification:** Added a regression test for the empty date; it passes.

## 3. Business profile update returning HTTP 400

- **Problem:** Saving a business profile could fail when optional fields were blank or a logo/signature was uploaded.
- **Cause:** Blank email was rejected, image data URLs could be larger than the backend's previous 1,000-character limit, and `businessType` / `signatureUrl` were missing from the backend schema/model.
- **Change:** Blank email is accepted, logo and signature values support the frontend's 580,000-character limit, and business type/signature URL are now validated and persisted. The shared JSON request limit already supports this payload size.
- **Files:** [`workspaceController.js`](services/workspace-service/controller/workspaceController.js), [`Workspace.js`](services/workspace-service/models/Workspace.js), [`api.test.js`](services/workspace-service/tests/api.test.js).
- **Verification:** Added a profile-payload validation test, including the image-size boundary; it passes.

## 4. Separate estimate/quotation page

- **Request:** “Add Estimate” should open an estimate editor and not behave/look like a sale invoice.
- **Change:** Added dedicated `EstimateQuotationPage` and `AddEstimatePage` route components. Shared item-entry logic is reused to avoid duplicating the large sales form, while estimate-specific labels and behaviors are selected separately.
- **Files:** [`EstimateQuotationPage.jsx`](../my-app/src/features/sales/EstimateQuotationPage.jsx), [`App.jsx`](../my-app/src/app/App.jsx), [`SalesPage.jsx`](../my-app/src/features/sales/SalesPage.jsx).

## 5. Estimate editor, preview, and save behavior

- The editor uses an estimate reference number and “Estimate Quotation” terms title.
- Estimate forms show Share, Round Off, and Total, but hide sales-only payment mode, Received, and Balance fields.
- Rounded totals are included in the save payload so the stored amount matches the displayed amount.
- Preview, sharing, history, and estimate-list labels identify the document as an estimate/quotation rather than a sale invoice.
- Closing a saved estimate preview returns to the estimate/quotation page.

## 6. Estimate API returning “Document type not found”

- **Problem:** The frontend requested `sales/estimate-quotation`, but the order service returned 404.
- **Cause:** The backend allowed `quotation` but not the frontend's `estimate-quotation` document type.
- **Change:** Added `estimate-quotation` to supported sale document types. Estimate quotations do not trigger inventory stock changes; the existing `quotation` type remains supported.
- **Files:** [`documentController.js`](services/order-service/controller/documentController.js), [`documents.test.js`](services/order-service/tests/documents.test.js).
- **Verification:** Added a test for type acceptance and no stock effect; it passes.

## 7. Authentication session returning HTTP 401

- **Problem:** `GET /auth/session` returned 401 for a previously stored token.
- **Meaning:** The token is expired/invalid (for example, if `JWT_SECRET` changed). The backend must reject it; accepting an invalid token would be unsafe.
- **Change:** The frontend clears the invalid saved token and now displays the session error on the sign-in screen. The backend message is generic and does not reveal token details.
- **Files:** [`auth.js`](packages/shared/src/auth.js), [`App.jsx`](../my-app/src/app/App.jsx), [`auth.test.js`](packages/shared/test/auth.test.js).
- **Verification:** Added a test confirming invalid tokens receive a safe 401 response.
- **Next step:** Sign in again with OTP. Keep `JWT_SECRET` stable across restarts; if a new login also gets 401, check that the auth service is loading the intended `.env`.

## 8. Overall validation and remaining checks

- Backend test suite: **23 passed, 0 failed**.
- Frontend ESLint: **passed**.
- Frontend production build: **passed**. Vite reports a bundle-size advisory for a chunk over 500 KB; the build still succeeds.
- Earlier API smoke workflow: **20/20 checks passed**.
- Still to verify manually: authenticated Gmail delivery and creating/saving an estimate in the running browser after signing in again.
