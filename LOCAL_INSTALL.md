# Integration reference

For the recommended root-level setup, run, restart, and redeployment commands, see [README.md](README.md) and [DEPLOYMENT.md](DEPLOYMENT.md). The two-terminal instructions below are an alternative development workflow.

Requires Node.js 22.12+ (tested with Node 24). SQLite is included.

Start the backend in a terminal at the project root:

```powershell
cd backend
npm install
npm run build
npm start
```

Start the frontend in another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173 and choose Get Started to register or Log In.

The backend loads backend/.env and defaults to port 3000. Vite forwards /api to http://127.0.0.1:3000, stripping the prefix. If the backend port changes, set API_TARGET before starting Vite. Both servers bind to loopback. Data persists in backend/email_marketing.db.

The authenticated workspace supports creating, listing, editing, and deleting contacts, campaign plans, email templates, and automation plans. All accounts share this local database. EngineMailer sending and incoming-mail acknowledgements are implemented but require the configuration below. Sequence execution, billing, analytics, and per-account data isolation are not implemented. Landing-page pricing and testimonials are existing placeholder content.

Authentication uses JWT bearer tokens in browser session storage, not cookies. CRUD routes require login. Configure JWT_SECRET before deployment. The root npm start command serves the built frontend and /api on the same origin. Use npm run build before starting. The Vite proxy is used only in development.

Verification, from the project root:

```powershell
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix frontend run lint
node scripts/smoke-test.mjs
```

Run the smoke test with both servers running. It checks authentication, validation, and CRUD through the frontend proxy, then removes its temporary test records.

Optional LOCAL_LOGIN_EMAIL and LOCAL_LOGIN_PASSWORD in backend/.env create or synchronize a local login on backend startup. The database stores its password as a bcrypt hash. Remove these variables to stop startup synchronization.

## EngineMailer and incoming email replies

The EngineMailer screen is at /app/mail. The API key is server-only in backend/.env. Sending uses the documented REST API v2 and submits a separate personalized message for each selected subscribed contact (maximum 100 per request). Review the template and recipients before sending. Include opt-out instructions in marketing content; this integration does not implement a public unsubscribe endpoint. Account quotas still apply.

Current setup requires verifying vtic.ph in the EngineMailer portal and supplying the company mailbox IMAP password/settings. ENGINEMAILER_DOMAIN_VERIFIED and AUTOREPLY_ENABLED remain false until setup is complete. No email was sent during integration tests.

1. Complete sending-domain verification at https://portal.enginemailer.com/Domains using your DNS provider.
2. After EngineMailer confirms verification, set ENGINEMAILER_DOMAIN_VERIFIED=true.
3. Confirm IMAP_HOST, IMAP_PORT (TLS, normally 993), IMAP_USER, IMAP_PASSWORD, and IMAP_FOLDER in backend/.env. The local application password is not the mailbox password.
4. Set AUTOREPLY_ENABLED=true and restart the backend once mailbox access is configured.

The inbox watcher uses read-only IMAP and checks once per minute while the backend is running. On first connection it records the current inbox position and ignores historical messages. Later new messages receive the configured acknowledgement via EngineMailer. It skips mailing lists, bounces, automated replies, messages addressed to another inbox, and mail from itself. Replies are limited to one per sender per 24 hours. The reply uses an Automatic reply subject; EngineMailer v2 does not expose reply-thread headers in the documented contract, so mail clients may show it as a separate conversation.

Submission history records accepted, failed, pending, and unknown outcomes. Accepted means EngineMailer queued the message, not confirmed inbox delivery. Requests use persistent deduplication keys. Pending or unknown submissions are not automatically retried because they may already have reached the provider. Check the EngineMailer portal before initiating another batch.

Test the adapter, API response handling, deduplication, subscription filtering, inbox cursor, and reply-loop prevention without sending live mail:

```powershell
cd backend
npm run build
node --test test/mail.cjs
```

Official API reference: https://enginemailer.zendesk.com/hc/en-us/articles/23132996552473-Submitting-Transactional-Emails-via-REST-API-Version-2


## AI Studio

See README.md for DeepSeek and fal key setup, supported media, and the single-conversation interface. Google API keys are no longer used. Run npm run check from the project root to build, lint, and run offline tests without sending email or paid generation requests.

EngineMailer domain status was checked in the portal on September 21, 2026: vtic.ph is Active and Email address validated. The local sending gate is enabled. No campaign was sent as part of setup. Automatic replies remain controlled separately by AUTOREPLY_ENABLED.


Email blasts use the authenticated account email as SenderEmail. The configured sender in .env supplies the verified domain and background-autoresponder identity; it no longer overrides logged-in blast senders. Sender names still use the configured organization name.

## Batch import contacts

Open Contacts, choose Download CSV template, fill it in, then select the CSV file and click Import CSV. Required headers and values are First name, Last Name, and Company. Position and Email are optional; the Position column may be omitted. Header order and capitalization can vary. Save as UTF-8 CSV. Quoted commas, escaped quotes, and multiline fields are supported.

Import up to 1,000 contacts / 1 MB at once. Contacts without an email are saved but cannot receive campaigns. Select the consent checkbox only when contacts have agreed to marketing emails; otherwise imported contacts are not subscribed. Duplicate email addresses (case-insensitive) and identical records without email are skipped. Existing records and subscription choices are preserved. The summary reports imported, duplicate, and invalid records; invalid records can be corrected and imported again.


