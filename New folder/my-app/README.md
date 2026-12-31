# Vyapar ERP Frontend

A React 19 + Vite frontend for the VyaparMP billing and business management application.

## Features

- Sales, purchase, inventory, party, payment, expense, banking, report, and POS pages
- Desktop and mobile login modal
- Phone and email OTP login
- OTP resend and verification error handling
- API-backed authentication, session restoration, and business setup
- Local persistence for application demo data

## Requirements

- Node.js 20 or newer
- The VyaparMP API gateway and Auth API running locally

## Run the frontend

```bash
npm install
npm run dev
```

In development, Vite proxies `/api/v1` requests to the API gateway at
`http://127.0.0.1:5000` by default. Set `VITE_API_PROXY_TARGET` to the gateway's
host URL if it uses another port (for example, Docker on port `5052`). Keep
`VITE_API_BASE_URL=/api/v1` to use the proxy. Use `VITE_API_BASE_URL` with an
absolute URL only when connecting directly to a remote API:

Create an optional `.env.local` file:

```env
VITE_API_BASE_URL=https://your-api-host/api/v1
```

## Authentication flow

1. Enter a valid 10-15 digit phone number or email address.
2. Send OTP through `POST /auth/otp/send`.
3. Enter the 6-digit OTP.
4. Verify through `POST /auth/otp/verify`.
5. The returned access token is stored locally and validated on refresh.
6. After authentication, create a business. Its record, owner membership,
   settings, and active financial year are saved through the Business API.

In development the Auth API returns `developmentOtp` and logs it in the backend
console. Do not expose OTP values or authentication secrets in production.
The other business pages still use demo/local data until their service APIs are
implemented and wired into the frontend.

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```
