# Codex Project Memory

This file keeps shared project context for future Codex sessions working in this repository.

## Project

Visible Marketing is a local email marketing workspace in `C:\Users\VTIC-CTO\Desktop\visible-marketing`.

- Frontend: React + TypeScript + Vite.
- Backend: NestJS + TypeORM + SQLite.
- Local database: `backend/email_marketing.db`.
- Production-style local server: `npm start`, served at `http://127.0.0.1:3001`.
- Development server: `npm run dev`.
- Full verification: `npm run check`.
- Build both apps: `npm run build`.
- Database backup: `npm run backup`.

The app is a local shared workspace. Do not assume it is a clean multi-tenant SaaS.

## Current Capabilities

- User registration and login use local accounts with bcrypt-hashed passwords.
- Contacts support CSV import. Required CSV fields: first name, last name, and company. Position is optional. Email is optional.
- Email templates support rich content:
  - Pasted bold formatting is preserved.
  - `**bold text**` is converted to HTML `<strong>bold text</strong>` before sending.
  - Pictures can be inserted into templates through the rich editor.
  - Email template list previews images as thumbnails instead of showing base64 text.
- Email blasts send one message per selected subscribed recipient.
- VTIC accounts send from the shared EngineMailer identity `haeus@vtic.ph`; Gmail accounts send from their connected Gmail identity.
- Gmail accounts send through connected Gmail OAuth.
- VTIC/domain accounts send through EngineMailer.
- Incoming email autoreplies use the company mailbox IMAP settings and EngineMailer, not Gmail.
- AI Studio uses DeepSeek for chat/tool decisions and fal.ai for image/video generation when keys are configured.

## Important Accounts And Local Passwords

These are website login credentials only. They are not Gmail or mailbox passwords.

- `akocariza@vtic.ph` uses `@dmin123`.
- `haeus@vtic.ph` uses `@dmin1234`.
- `scsminc88@gmail.com` was reset to `@dmin123`.

Never print secrets from `.env`, Google OAuth JSON, API keys, mailbox passwords, or refresh tokens.

## Email Sending

EngineMailer:

- VTIC/domain users send through EngineMailer.
- The configured EngineMailer sender is `haeus@vtic.ph` for all VTIC/domain website accounts.
- The EngineMailer sender and API key are configured in `.env`; do not expose the API key.

Gmail:

- Shared Google OAuth client is configured in `backend/.env`.
- Gmail API is enabled in Google Cloud.
- OAuth app is still in Testing mode unless the user has changed it.
- `kyleocariza21@gmail.com` was added as a test user.
- A Gmail website user must still click `Connect Gmail` in Email Center and grant the Gmail send permission before sending.
- Gmail sending permission is per mailbox/account. The shared OAuth client does not mean every Gmail account is already connected.
- Do not send real test emails unless the user explicitly gives recipient and content.

EngineMailer sender behavior:

- VTIC and other non-Gmail website accounts send through the single configured EngineMailer identity `haeus@vtic.ph`.
- Gmail website accounts continue to send through their own connected Gmail mailbox.

## Recent Implementation Notes

Template formatting:

- Backend Markdown-style bold conversion lives in `backend/src/emails/utils/template.service.ts`.
- Merge fields are evaluated separately for every contact during a blast. Supported built-ins are `{{firstName}}`, `{{lastName}}`, `{{company}}`, `{{position}}`, and `{{email}}`; spacing, case, underscores, and hyphens are accepted.
- Contact values are HTML-escaped before insertion so imported contact data cannot corrupt the saved email layout.
- Template create/update validation lives in `backend/src/emails/emails.service.ts`.
- Frontend rich editor and template list preview live in `frontend/src/pages/Workspace.tsx`.
- Email Center preview lives in `frontend/src/pages/MailCenter.tsx` and can render the final subject/body for a selected recipient before sending.
- After changing backend send logic, restart the server. An old process on port `3000` can keep sending old behavior.

Images in templates:

- The template editor stores inserted images as data URLs inside the HTML.
- Keep image size limits conservative because email providers reject large HTML messages.
- The records table must not render raw template content with `String(row.content)` because image data URLs become huge text.

AI Studio:

- `DEEPSEEK_API_KEY` and `FAL_KEY` are expected in `backend/.env`.
- Keep provider keys server-side only.

## Running The Website

From the project root:

```powershell
npm run build
npm start
```

`backend/.env` is loaded by absolute path, so EngineMailer and AI keys are available whether the app is started from the repository root, an IDE, or the backend folder.

Open:

```text
http://127.0.0.1:3001
```

If port `3000` is in use:

```powershell
netstat -ano | Select-String ':3000'
Stop-Process -Id <PID> -Force
npm start
```

## Verification

Use focused checks for the changed area first:

```powershell
npm --prefix frontend run build
npm --prefix backend run build
node --test backend/test/mail.cjs
node --test backend/test/contacts.cjs
node --test backend/test/ai.cjs
```

Use full check when practical:

```powershell
npm run check
```

## Working Rules

- Before database edits, prefer `npm run backup`.
- Do not overwrite unrelated user changes.
- Do not dump `.env` or secret JSON files.
- If changing send behavior, verify both EngineMailer and Gmail paths when possible.
- Port `3000` is reserved on this Windows machine. The project is standardized on `127.0.0.1:3001`.
- Use `rg` for searches.
