# Daily Engineering Report

**Date:** 23 December 2026

**Project:** VyaparApp - Google Profile Manager Integration

---

## Delivery Snapshot

| Area | Outcome |
| Frontend setup flow | 10-step Google Business Profile workflow completed |
| Backend setup API | Dedicated workspace endpoints added |
| Google OAuth | Secure authorization URL and callback flow implemented |
| Data persistence | Setup and connection details saved to the active business |
| Validation | Frontend build/lint passed; backend full suite passed |

## Executive Summary

Today’s work completed the Google Profile Manager integration from the sign-in button through the full business setup flow.

The frontend now loads the active business, restores saved setup data, and lets the user complete the business name, category, business type, address, existing-profile match, map pin, contact details, consent, and verification method steps.

The backend now exposes dedicated Google Profile setup and OAuth endpoints inside the workspace service. Setup data is validated and stored in the active business settings. OAuth state is signed with an expiry, and the callback exchanges the authorization code for Google account details.

The Google access-blocked screen shown by the user is a Google OAuth consent-screen configuration issue. The OAuth app is currently in Testing mode and the signed-in account is not an approved test user. This is not a frontend or backend API failure.

## Work Completed

### 1. Google Profile Manager frontend

- Sign-in button now starts the backend OAuth flow.
- Added loading and error states for OAuth connection.
- Added a 10-step setup flow matching the supplied screens.
- Active business details load from the backend.
- Saved setup values restore after refresh.
- OAuth callback code and state are processed automatically.
- Successful connection transitions to the setup flow.

**Key file:** [`GoogleProfileManagerPage.jsx`](../my-app/src/features/integrations/GoogleProfileManagerPage.jsx)

### 2. Dedicated frontend API

- Added setup load/save API calls.
- Added OAuth start API call.
- Added OAuth callback API call.
- Uses the existing authenticated API client and active business header.

**Key file:** [`googleProfileApi.js`](../my-app/src/features/integrations/googleProfileApi.js)

### 3. Workspace backend endpoints

Added authenticated workspace endpoints:

- `GET /businesses/:id/google-profile`
- `PATCH /businesses/:id/google-profile`
- `POST /businesses/:id/google-profile/oauth/start`
- `POST /businesses/:id/google-profile/oauth/callback`

The setup endpoint validates all fields, updates the active workspace profile fields, and stores the complete setup object in business settings.

**Key file:** [`workspaceController.js`](services/workspace-service/controller/workspaceController.js)

### 4. OAuth security

- OAuth state contains business ID and expiry.
- State is HMAC-signed using a backend secret.
- State signature is verified with constant-time comparison.
- Callback verifies business ID and expiry.
- Authorization code is exchanged on the backend.
- Google profile details are loaded using the access token.
- Access tokens and refresh tokens are not exposed to the frontend.

### 5. Environment configuration

The backend supports:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URI`
- `GOOGLE_OAUTH_STATE_SECRET`

The redirect URI must exactly match the authorized redirect URI configured in Google Cloud Console.

**Key file:** [`.env.example`](.env.example)

## Google Access-Blocked Fix

The screenshot shows:

> Access blocked: vyapar-billing has not completed the Google verification process

This means the OAuth consent screen is in Testing mode or the app has not been published. The browser is rejecting the account before the callback reaches the application.

### Recommended fix for development

1. Open Google Cloud Console.
2. Select the project that owns the `vyapar-billing` OAuth client.
3. Open **APIs & Services > OAuth consent screen**.
4. Open **Audience** or **Test users**.
5. Add `atlaknotssolutions@gmail.com` as a test user.
6. Save the changes.
7. Retry Google sign-in.

The test user must match the account shown in the access-blocked screen.

### Production fix

For public users, publish the OAuth consent screen and complete Google verification where required.

Google verification can require:

- Verified domain ownership
- Privacy Policy URL
- Terms of Service URL
- App homepage
- App logo
- Security and scope review

Do not switch to production merely for local testing. Add the account as a test user first.

## Verification

| Check | Result |
|:--|:--|
| Frontend ESLint | Passed |
| Frontend production build | Passed |
| Workspace service tests | 4 passed, 0 failed |
| Full backend suite | 26 passed, 0 failed |
| `git diff --check` | Passed |

The frontend build produced only the existing non-blocking Vite large-chunk advisory.

## Current Limitations

| Area | Status |
|:--|:--|
| Google OAuth credentials | Configured in the local backend `.env` |
| Google test user | Must be added in Google Cloud Console |
| Consent-screen publication | Required for public production users |
| Google Business Profile API | OAuth scope is requested; live business account creation still depends on Google account/API permissions |
| Browser callback | Frontend handles `code` and `state` after Google redirects |

## Next Steps

1. Add the signed-in Google account as an OAuth test user.
2. Confirm the redirect URI is registered exactly in Google Cloud Console.
3. Retry sign-in from `/google-profile-manager`.
4. Confirm the callback stores the Google connection in the workspace.
5. For public release, publish and verify the OAuth consent screen.
