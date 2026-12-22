# ORBIT — Multi-Business Management Platform

An invitation-only, multi-tenant management platform. React uses Firebase Client Authentication; the Express API is the authorization boundary; Firestore stores business-scoped data.

## Deployment and API connection

The Firebase project `orbit-platform-2026` (display name **ORBIT**) hosts the frontend at [https://orbit-platform-2026.web.app](https://orbit-platform-2026.web.app). The production Express API is hosted on Render at [https://admin-app-sbyf.onrender.com](https://admin-app-sbyf.onrender.com).

Production frontend API base (`frontend/.env.production`):

```env
VITE_API_URL=https://admin-app-sbyf.onrender.com/api
```

For local development, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL=http://localhost:3000/api` (or your local backend's API base URL). Restart Vite after changing environment variables.

The frontend gets a Firebase ID token from Firebase Client Auth and sends it as `Authorization: Bearer <token>` on API requests. The backend verifies the token and checks the user's active Firestore profile. The centralized API client builds the `/api/auth/me`, `/api/businesses`, and business-scoped API URLs from `VITE_API_URL`.

The initial administrator setup page is `/setup`. It requires `INITIAL_SUPER_ADMIN_SETUP_KEY` to be configured as a backend-only secret with at least 32 characters. Generate a key with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and configure it in the backend environment (for production, use the Render secret/environment settings). The server creates the Firebase Auth user, generates the UID, and atomically saves the `userProfiles/{uid}` record with `role: super_admin` and `status: active`. The setup can only complete once; remove the setup key from the backend after the initial account is created. Do not put this key in frontend environment variables or source control. The role and status are deliberately assigned by the server, not chosen by the browser.

The backend CORS allowlist includes the Firebase Hosting origin `https://orbit-platform-2026.web.app`; `FRONTEND_ORIGIN` adds comma-separated origins such as `http://localhost:5173`. Set Render's `FRONTEND_ORIGIN` to `https://orbit-platform-2026.web.app,http://localhost:5173` if both should be explicit, and redeploy after backend changes. Keep `GOOGLE_APPLICATION_CREDENTIALS` pointed at the Render Secret File (`/etc/secrets/firebase-admin.json`); never put service-account credentials in frontend variables or source control.

Deploy frontend changes with:

```sh
firebase deploy --only hosting --project orbit-platform-2026
```

Firebase Hosting rewrites client-side routes to `index.html`. API requests go directly to Render; Firebase Functions are not used to serve the API.

## Architecture

```text
React + Vite
  ├─ Firebase Authentication (ID token)
  └─ HTTPS REST requests with Bearer ID token
       ↓
Express API on Render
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

## Security notes

- Self-service signup creates a Firebase Authentication identity only; it does not assign a role or business. An administrator must provision an active server-managed profile before the account can access the API.
- Roles and tenant assignments are read from Firestore user profiles on the server, not trusted from browser input or custom claims.
- Firestore rules deny direct client access. Data access goes through the Admin SDK and server-side authorization.
- Business websites sign event requests using HMAC-SHA256 with a per-business secret. Secrets are encrypted at rest using `INTEGRATION_ENCRYPTION_KEY`; only the plaintext is returned once at provisioning. Requests include a timestamp and unique event ID; timestamp freshness and Firestore event IDs provide replay protection and idempotency.
- In production, require HTTPS, use a managed secret store/KMS for encryption keys, configure restrictive CORS, set rate limits and payload limits, rotate/revoke integration credentials, and use structured, redacted logs and monitoring.
- Firebase Authentication user creation and Firestore writes cannot share a transaction. Provisioning compensates by deleting the newly created Auth user if the profile/business writes fail.
- The signed website webhook is server-to-server: `POST /api/integrations/:businessId/events`. Never expose its signing secret in browser code.

## Development setup

Requirements: Node.js 20+ and a Firebase project (or Firebase emulators).

1. Copy `frontend/.env.example` to `frontend/.env` and set Firebase web app values plus the local `VITE_API_URL`. `frontend/.env.production` contains public Firebase web-app settings and the Render API base; these are not server secrets.
2. Copy `backend/.env.example` to `backend/.env`. Configure `GOOGLE_APPLICATION_CREDENTIALS` to a Firebase service-account file outside the repository, `FRONTEND_ORIGIN` to allowed local/production origins, and a random 32-byte hex `INTEGRATION_ENCRYPTION_KEY`.
3. Install and start with `npm install` and `npm run dev`.
4. For a new installation, configure `INITIAL_SUPER_ADMIN_SETUP_KEY` on the backend, open `/setup`, and create the initial platform administrator. The server stores its generated UID, email, display name, role, and status in Firestore. Remove the setup key after this one-time flow. For an existing Firebase Auth user, bootstrap its UID with the backend service credentials instead:

   ```sh
   npm run bootstrap:super-admin -w backend -- <firebase-auth-uid>
   ```

   The command requires `SUPER_ADMIN_BOOTSTRAP_UIDS` to include that UID. The bootstrap command assigns the server-side profile role; it does not create public signup.
5. From the platform dashboard create a business and its administrator. The generated website secret is shown once; store it securely and use the webhook signing contract below. Integration status is `pending` until that website successfully sends its first event, then becomes `connected`.

## Webhook contract

`POST /api/integrations/:businessId/events` accepts JSON:

```json
{ "id": "unique-event-id", "type": "event.name", "occurredAt": "2026-01-01T12:00:00.000Z", "data": {} }
```

Headers: `X-Integration-Timestamp` (Unix seconds), `X-Integration-Signature` (`sha256=<hex HMAC>`). Sign the UTF-8 bytes of `<timestamp>.<raw-request-body>` with the one-time business secret. Retries with the same event ID are safe and return `duplicate: true`.

## Development phases

1. **Foundation:** monorepo, Firebase auth, server-side role/tenant checks, business/admin provisioning, configurable feature flags, starter dashboards, signed webhook intake.
2. **Operational hardening:** automated tests, Firestore indexes/rules review, rate limiting, secret rotation UI, audit log, structured monitoring and deployment pipeline.
3. **Modular business capabilities:** feature registry, per-feature APIs and dashboard widgets; add capabilities without baking industry assumptions into the core.
4. **Scale and self-service:** queues for high-volume events, analytics projections, billing/quotas, and optionally public registration behind explicit verification and abuse controls.

Current dashboards are intentionally generic; business feature configuration is persisted but industry-specific operations and analytics are not implemented yet.
