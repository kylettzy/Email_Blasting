# Run, update, and deploy Visible Marketing

## Requirements

- Node.js 24 LTS and npm on Windows or Linux.
- A persistent writable filesystem for SQLite. This app is designed for one long-running server process, not stateless/serverless hosting.
- Outbound access to api.deepseek.com, queue.fal.run, fal.media, storage.googleapis.com and EngineMailer; outbound IMAP/TLS on port 993 if inbox replies are enabled.

## First installation

1. Copy or check out this project, excluding node_modules, build output, .env files, databases, and backups from any public source archive.
2. Open a terminal at the project root and run `npm run setup`.
3. Edit `backend/.env`. Setup never overwrites an existing file. On a new install it copies the example and generates a random JWT secret.
4. Run `npm run check` to build and verify.
5. Run `npm start` and open http://127.0.0.1:3001. The website and /api routes are served together.
6. Register an account, or optionally set LOCAL_LOGIN_EMAIL and LOCAL_LOGIN_PASSWORD before startup to create/synchronize a local account.

For development, run `npm run dev` instead of `npm start`. Open http://127.0.0.1:5173. Stop it with Ctrl+C; both child servers are stopped. Do not run development and production modes simultaneously on the same API port.

## Environment settings

All secrets belong in backend/.env (or the server's environment). The latter overrides .env. Never publish this file or prefix secrets with VITE_.

| Setting | Purpose |
| --- | --- |
| PORT | Backend and built website port; default 3000 |
| HOST | Bind address; default 127.0.0.1. Use 0.0.0.0 only when your deployment needs external access |
| DATABASE_PATH | SQLite path, relative to backend/ or absolute; default ./email_marketing.db |
| JWT_SECRET | Long random authentication secret; preserve it across deployments |
| LOCAL_LOGIN_EMAIL / LOCAL_LOGIN_PASSWORD | Optional startup account creation/password synchronization |
| ENGINEMAILER_API_KEY | EngineMailer API key |
| ENGINEMAILER_SENDER_EMAIL / ENGINEMAILER_SENDER_NAME | Sender identity |
| ENGINEMAILER_DOMAIN_VERIFIED | Set true only after confirming the sender domain in EngineMailer |
| IMAP_HOST / IMAP_PORT / IMAP_USER / IMAP_PASSWORD / IMAP_FOLDER | Inbox connection; TLS is required, normally port 993 |
| AUTOREPLY_ENABLED | true enables polling; false disables it |
| AUTOREPLY_TEXT | Automatic acknowledgement text |
| DEEPSEEK_API_KEY | Server-only DeepSeek API key |
| DEEPSEEK_MODEL | Optional chat model; default deepseek-flash |
| FAL_KEY | Server-only fal API key for FLUX pictures and Wan videos |

The DB_HOST/DB_PORT/DB_USERNAME/DB_PASSWORD/DB_DATABASE entries in older example files do not select PostgreSQL. This version uses SQLite.

After changing .env: stop the backend and run `npm start`. No rebuild is needed for environment-only changes. After changing source: rebuild before restarting. If using development mode, stop and restart `npm run dev` to reload environment settings.

## Redeployment without losing data

1. Run `npm run backup`. It uses SQLite VACUUM INTO for a consistent snapshot even while the app is running. Keep a secure off-machine copy of the snapshot and .env.
2. Stop the app (Ctrl+C locally, or your service manager on a server).
3. Preserve backend/.env, the database selected by DATABASE_PATH, and backups/. Copy the new source into place. Do not copy a fresh empty database over the existing file.
4. Run `npm run setup` to reinstall exact dependencies from the backend and frontend lockfiles. The backend .npmrc preserves the existing peer-dependency resolution mode.
5. Run `npm run check`. Do not restart with a failed build.
6. Run `npm start` or restart your server service.
7. Open /login, sign in, check the contact list, /app/mail, and /app/ai. Check the terminal for startup errors. Do not send an email or generate paid media just to test deployment unless you intend that operation.

SQLite schema synchronization is currently enabled at startup. Back up before upgrades. Review schema changes before applying them to valuable production data; this repository does not yet have versioned database migrations.

## Server hosting

Use one Node.js process on a persistent VM or host. Place HTTPS in front of the app with your reverse proxy. Forward all website paths and /api paths to the same Node port without stripping the /api prefix. Client-side routes such as /app/ai support direct links and refreshes.

Example Nginx location block inside your existing HTTPS server configuration:

```nginx
location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 2400s;
}
```

Long timeouts accommodate sequential email batches and media generation. Configure TLS certificates with your hosting provider. On Linux, a minimal systemd service can be adapted to your actual account and paths:

```ini
[Unit]
Description=Visible Marketing
After=network-online.target

[Service]
Type=simple
User=visible-marketing
WorkingDirectory=/opt/visible-marketing
Environment=NODE_ENV=production
ExecStart=/usr/bin/node /opt/visible-marketing/scripts/start.cjs
Restart=on-failure
RestartSec=5
TimeoutStopSec=40

[Install]
WantedBy=multi-user.target
```

Create the service user and grant it read access to source/.env and write access to the database directory. Use an absolute DATABASE_PATH outside the release folder for deployments that replace whole directories. Provision the containing directory before startup. This repository does not install or activate a system service automatically.

Run only one instance with AUTOREPLY_ENABLED=true. Multiple instances can race on inbox polling and sender cooldowns. A public deployment also needs access controls appropriate to the shared-workspace design; account registration is currently open.

## Rollback

Stop the app. Restore the previous source release and its lockfiles, then reinstall and build. If schema changes prevent running the old version, restore the matching database backup while the app is stopped. A restored snapshot discards newer data and can roll back inbox cursors and delivery deduplication records: set AUTOREPLY_ENABLED=false and review delivery history before resuming any sending. Preserve the original current database separately before restoring.

## Troubleshooting

- **AI connection missing:** fill DEEPSEEK_API_KEY and FAL_KEY in backend/.env, restart the backend, and open the correct app port. Frontend environment variables cannot configure server keys.
- **Port already in use:** stop the previous instance or change PORT in backend/.env. The root development command configures the matching proxy automatically.
- **Website returns 404:** run `npm run build` from the root before `npm start`; the built frontend must stay alongside the backend.
- **Missing data:** verify DATABASE_PATH and start through the root command so the working directory is consistent.
- **EngineMailer blocked:** verify the sender domain in the provider portal before enabling the local gate. Local configuration does not perform external domain verification.
- **SQLite install failure:** use Node 24 on a supported platform; if no prebuilt driver is available, install the platform's native build prerequisites and rerun setup.
- **AI generation fails:** check provider API credits, permissions, model access and quota. Unknown submissions may have incurred usage; inspect the provider dashboard before submitting again. Check again on a saved job only polls and downloads; it does not submit a new generation.


## Gmail OAuth deployment

Follow GMAIL_SETUP.md. Configure GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REDIRECT_URI, and GMAIL_TOKEN_ENCRYPTION_KEY. Preserve the encryption key together with the database across deployments. Allow outbound HTTPS to accounts.google.com, oauth2.googleapis.com, openidconnect.googleapis.com, and gmail.googleapis.com. Register the exact production HTTPS /app/mail redirect URI. Users must connect the same Gmail address as their website login. Google production consent/verification requirements apply.
