# Vyapar ERP Frontend

A React 19 + Vite frontend for the VyaparMP billing and business management application.

## Features

- Sales, purchase, inventory, party, payment, expense, banking, report, and POS pages
- Desktop and mobile login modal
- Phone and email OTP login
- OTP resend and verification error handling
- API-backed authentication with local session restoration
- Local persistence for application demo data

## Requirements

- Node.js 20 or newer
- The VyaparMP API gateway and Auth API running locally

## Run the frontend

```bash
npm install
npm run dev
```

The default API base URL is `http://localhost:5165/api/v1`.

Create an optional `.env.local` file:

```env
VITE_API_BASE_URL=http://localhost:5165/api/v1
```

## Authentication flow

1. Enter a valid 10-15 digit phone number or email address.
2. Send OTP through `POST /auth/otp/send`.
3. Enter the 6-digit OTP.
4. Verify through `POST /auth/otp/verify`.
5. The returned access token is stored locally and validated on refresh.

In development the Auth API returns `developmentOtp` and logs it in the backend
console. Do not expose OTP values or authentication secrets in production.

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```
