# ORBIT — Multi-Business Management Platform

An invitation-only, multi-tenant management platform foundation. The client handles sign-in and presentation; the Express API is the authorization boundary; Firestore stores business-scoped data.

## Firebase deployment

The Firebase project `orbit-platform-2026` (display name **ORBIT**) and web app are configured. The frontend is deployed at **https://orbit-platform-2026.web.app**. Firebase Hosting serves the SPA; `/api/**` rewrites to the `api` Cloud Function in `us-central1`. Email/Password authentication is configured for sign-in; the app has no public sign-up page.

The current Firebase plan is Spark. Static Hosting is live, but Firebase Cloud Functions and Secret Manager require the Blaze (pay-as-you-go) plan. The API function, API rewrite target, Firestore database and authentication providers are not yet live/configured. No billing upgrade was made. Do not treat the hosted UI as production-ready until the following are completed:

1. Choose a Firestore location (it cannot be changed after database creation), enable the Cloud Firestore API, and create the `(default)` database. For example, Europe multi-region:

   ```sh
   firebase firestore:databases:create "(default)" --location eur3 --project orbit-platform-2026
   firebase deploy --only firestore --project orbit-platform-2026
   ```

2. Upgrade to Blaze to enable Cloud Functions and Secret Manager. Before deploying, create the encryption secret:

   ```sh
   node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | firebase functions:secrets:set INTEGRATION_ENCRYPTION_KEY --data-file - --project orbit-platform-2026
   firebase deploy --only functions,hosting,firestore --project orbit-platform-2026
   ```

   Keep the secret value safe and stable; rotating it requires re-encrypting existing integration credentials. The command above generates and pipes it without printing it.
3. Email/Password sign-in is enabled with `firebase deploy --only auth`. Create the single initial Super Admin account under Firebase Console → Authentication → Users, then bootstrap that existing UID with the backend service credentials. No ORBIT account has been created yet. The app does not expose a sign-up page; users without an active ORBIT profile cannot access the API.
4. Enabling Email/Password also permits direct Firebase Auth API clients to create unprovisioned Firebase identities; those identities cannot access ORBIT data or APIs. For a strict server-enforced block on self-registration, upgrade Firebase Authentication to Identity Platform and deploy `denyPublicRegistration`. `requireProvisionedAccount` only allows active ORBIT profiles to sign in, and Admin SDK provisioning bypasses the registration hook.

The deployed frontend can currently be viewed, but API-backed sign-in and dashboards will not work until the paid-plan/API setup above is completed. Firebase setup and deployment steps are included here so no live backend functionality is implied.

## Architecture

```text
React + Vite
  ├─ Firebase Authentication (ID token)
  └─ HTTPS REST requests with Bearer ID token
       ↓
Express API
  ├─ Verifies Firebase ID token
  ├─ Loads active user profile and enforces role/business scope
  ├─ Provisions businesses and administrator accounts
  └─ Receives signed, idempotent website events
       ↓
Firestore (businesses/{businessId}/events, userProfiles/{uid})
Firebase Admin SDK (server only)
```

The UI never receives Firebase Admin credentials or website integration secrets. Business administrators have one `businessId` on their server-managed profile; all tenant API operations enforce it independently of URL parameters. Super-admins can select a business explicitly.

## Project structure

```text
.
├── backend/
│   ├── scripts/bootstrap-super-admin.js
│   └── src/
│       ├── config/          # Environment validation
│       ├── middleware/      # Authentication and role/tenant authorization
│       ├── routes/          # Auth, business management, signed webhooks
│       ├── services/        # Provisioning, Firestore, encrypted credentials
│       └── app.js
├── frontend/
│   └── src/
│       ├── auth/             # Firebase session and protected routes
│       ├── components/       # Shared navigation and dashboard shell
│       ├── lib/              # Firebase client and authenticated API
│       └── pages/            # Sign-in, platform and business dashboards
└── README.md
```

## Security and integration notes

- Public registration has no UI; the Firebase `denyPublicRegistration` blocking function rejects client-side account creation once Firebase Authentication with Identity Platform is enabled and the function is deployed. The API also rejects sign-ins and requests from accounts without an active server-managed profile.
- Roles and tenant assignments are read from Firestore user profiles on the server, not trusted from browser input or custom claims.
- Firestore rules deny direct client access. Data access goes through the Admin SDK and server-side authorization.
- Business websites sign event requests using HMAC-SHA256 with a per-business secret. Secrets are encrypted at rest using `INTEGRATION_ENCRYPTION_KEY`; only the plaintext is returned once at provisioning. Requests include a timestamp and unique event ID; timestamp freshness and Firestore event IDs provide replay protection and idempotency.
- In production, require HTTPS, use a managed secret store/KMS for encryption keys, configure restrictive CORS, set rate limits and payload limits, rotate/revoke integration credentials, and use structured, redacted logs and monitoring.
- Firebase Authentication user creation and Firestore writes cannot share a transaction. Provisioning compensates by deleting the newly created Auth user if the profile/business writes fail.
- Configure Firestore rules in `backend/firestore.rules` before enabling client Firestore access; this application intentionally performs data operations through the backend.

## Development setup

Requirements: Node.js 20+ and a Firebase project (or Firebase emulators).

1. Copy `frontend/.env.example` to `frontend/.env` and set the Firebase web app values plus `VITE_API_URL`. For Firebase Hosting, the public ORBIT web app settings are already in the tracked `frontend/.env.production`; these values identify the Firebase client project and are not server secrets.
2. Copy `backend/.env.example` to `backend/.env`. Configure `GOOGLE_APPLICATION_CREDENTIALS` to a Firebase service-account file outside the repository, and set a random 32-byte hex `INTEGRATION_ENCRYPTION_KEY`.
3. Install and start:

   ```sh
   npm install
   npm run dev
   ```

4. Create an Auth user in Firebase Console with the intended super-admin email, then bootstrap that existing UID:

   ```sh
   npm run bootstrap:super-admin -w backend -- <firebase-auth-uid>
   ```

   The command requires `SUPER_ADMIN_BOOTSTRAP_UIDS` to include the same UID. Sign in at the frontend. The bootstrap command assigns the server-side profile role; it does not create public signup.
5. From the platform dashboard create a business and its administrator. The generated website secret is shown once; store it securely and use the webhook signing contract below. Integration status is `pending` until that website successfully sends its first event, then becomes `connected`.

## Webhook contract

`POST /api/integrations/:businessId/events` accepts JSON:

```json
{ "id": "unique-event-id", "type": "event.name", "occurredAt": "2026-01-01T12:00:00.000Z", "data": {} }
```

Headers: `X-Integration-Timestamp` (Unix seconds), `X-Integration-Signature` (`sha256=<hex HMAC>`). Sign the UTF-8 bytes of `<timestamp>.<raw-request-body>` with the one-time business secret. Retries with the same event ID are safe and return `duplicate: true`.

## Development phases

1. **Foundation (this phase):** monorepo, Firebase auth, server-side role/tenant checks, business/admin provisioning, configurable feature flags, starter dashboards, signed webhook intake.
2. **Operational hardening:** automated tests, Firestore indexes/rules review, rate limiting, secret rotation UI, audit log, structured monitoring and deployment pipeline.
3. **Modular business capabilities:** feature registry, per-feature APIs and dashboard widgets; add capabilities without baking industry assumptions into the core.
4. **Scale and self-service:** queues for high-volume events, analytics projections, billing/quotas, and optionally public registration behind explicit verification and abuse controls.

Current dashboards are intentionally generic; business feature configuration is persisted but industry-specific operations and analytics are not implemented yet.
