# Daily Engineering Report

**Date:** 24 December 2026

**Project:** VyaparApp / AK Billing - Frontend UX, Finance Logic, SEO

---

## Delivery Snapshot

| Area | Outcome |
| Sales workflow | Recent-first invoice list, 10-row pagination, exact print/preview columns |
| Sale Order workflow | Party dropdown, table settings, terms library, size calculation, share menu |
| Size calculation | Size option available across sales, sale order, delivery challan, and purchase pages |
| Sharing | Device share, WhatsApp, and Email enabled across all relevant entry pages |
| Party balances | Amount and pending balance calculated from all sale/purchase documents |
| SEO and branding | AK Billing logo, metadata, robots.txt, sitemap.xml added |
| Validation | Frontend build and targeted lint passed; backend suite passed |

## Executive Summary

Today's work focused on completing the business-entry workflows and improving the finance calculations shown to users.

The Sales page now displays the newest invoices first, uses a 10-record pagination limit, and keeps print/preview columns aligned with the visible entry table. Size expressions such as `16*16` now calculate and populate the quantity or calculated-size result where applicable.

The Sale Order and Estimate/Quotation forms received the supplied polished UI behavior: saved terms selection, add-term modal, party search/add party dropdown, table column settings, and functional share options.

Party Amount and Pending Balance now derive from the full transaction history instead of only the party's opening balance. The calculation fetches every backend page so totals are not limited to the first 200 documents.

The application branding and SEO files were also added for AK Billing, including the supplied logo, page metadata, structured data, robots.txt, and sitemap.xml.

## Work Completed

### 1. Sales page improvements

- Invoice list is sorted newest first.
- Pagination added with 10 invoices per page.
- Previous/Next and page-number controls added.
- Print list hides pagination controls.
- Preview and print item tables match the visible sale-entry columns.
- Enabled item fields and custom fields are reflected in preview/print.
- Category item counts update automatically when products are added or moved.

**Key file:** [`SalesPage.jsx`](../my-app/src/features/sales/SalesPage.jsx)

### 2. Size calculation and column option

- Added `Size` to the item-column settings menu.
- Valid expressions such as `16*16` calculate to `256`.
- Invalid or empty expressions show `—`.
- Added Size behavior to:
  - Sales
  - Sale Orders
  - Delivery Challans
  - Purchase Bills

The Size column can be enabled or removed from the table settings menu without changing unrelated columns.

**Key files:**

- [`SalesPage.jsx`](../my-app/src/features/sales/SalesPage.jsx)
- [`SaleOrdersPage.jsx`](../my-app/src/features/sales/SaleOrdersPage.jsx)
- [`DeliveryChallanPage.jsx`](../my-app/src/features/delivery-challans/DeliveryChallanPage.jsx)
- [`PurchasePage.jsx`](../my-app/src/features/purchases/PurchasePage.jsx)

### 3. Sale Order UI and behavior

- Party search dropdown added.
- Party balance shown in the dropdown.
- Add Party modal connected.
- Table settings menu added.
- Optional columns added:
  - Item Category
  - Item Code
  - HSN/SAC Code
  - Description
  - Discount
  - Size
- Terms & Conditions title picker added.
- Add Terms & Condition modal added.
- Saved terms are persisted in browser storage.
- Share menu connected to device share, WhatsApp, and Email.

**Key file:** [`SaleOrdersPage.jsx`](../my-app/src/features/sales/SaleOrdersPage.jsx)

### 4. Estimate/Quotation terms UI

- Estimate/Quotation now uses the terms library.
- `Estimate Quotation` default title added.
- Saved terms options appear in the title picker.
- Add Terms & Condition modal uses the polished four-column applicability layout.

**Key file:** [`SalesPage.jsx`](../my-app/src/features/sales/SalesPage.jsx)

### 5. Share options

Functional share options were added across the relevant entry workflows:

- Share via device
- Share by WhatsApp
- Share by email

Covered areas include:

- Sales and Sale Orders
- Delivery Challans
- Credit and Debit Notes
- Payment-In and Payment-Out
- Purchase Bills, Purchase Orders, and Purchases
- Expenses

The shared utility now exposes a native device-share helper. Unsupported browser APIs and share cancellation are handled without showing a false failure.

**Key file:** [`sharing.js`](../my-app/src/shared/utils/sharing.js)

### 6. Party Amount and Pending Balance

Party list values now use transaction-based calculations:

- **Amount:** sum of all Sale Invoice totals and Purchase Bill totals for the party.
- **Pending Balance:** opening balance + sale pending - purchase pending.
- Positive pending balance is shown as a collection balance.
- Negative pending balance is shown as a payment-to-pay balance.
- Balance filters use Pending Balance.
- All backend pagination pages are fetched so totals include every document.

**Key file:** [`PartiesPage.jsx`](../my-app/src/features/parties/PartiesPage.jsx)

### 7. AK Billing branding and SEO

- Supplied AK Billing logo copied into the public assets.
- Favicon and Apple touch icon updated.
- SEO title and description added.
- Keywords and author metadata added.
- Open Graph metadata added.
- Twitter card metadata added.
- Theme color and robots metadata added.
- SoftwareApplication structured data added.
- `robots.txt` added with sitemap reference.
- `sitemap.xml` added for the `https://akbilling.com` domain.

**Key files:**

- [`index.html`](../my-app/index.html)
- [`ak-billing-logo.png`](../my-app/public/ak-billing-logo.png)
- [`robots.txt`](../my-app/public/robots.txt)
- [`sitemap.xml`](../my-app/public/sitemap.xml)

## Verification

| Check | Result |
|:--|:--|
| Frontend production build | Passed |
| Targeted frontend ESLint | Passed |
| Sitemap XML validation | Passed |
| `git diff --check` | Passed |
| Backend full suite | 26 passed, 0 failed |

The frontend build produced only the existing non-blocking Vite large-chunk advisory.

## Current Limitations

| Area | Status |
|:--|:--|
| Native device sharing | Requires browser support and a secure context, typically HTTPS |
| Sitemap domain | Uses `https://akbilling.com` |
| Custom terms storage | Sale Order terms currently use browser-local storage |
| SEO canonical URL | Not added because a root `href="/"` was treated as an asset by Vite |

## Next Steps

1. Verify the final UI on desktop and mobile widths.
2. Confirm native share behavior on HTTPS/mobile browsers.
3. Confirm the sitemap routes against the live deployment.
4. Move Sale Order terms to backend storage if cross-device persistence is required.
5. Add a production canonical URL after the final deployment domain is confirmed.
