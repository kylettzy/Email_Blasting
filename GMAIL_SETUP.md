# Gmail sending setup

The Email Center routes @gmail.com and @googlemail.com accounts through Gmail after each user connects their mailbox. VTIC accounts continue using EngineMailer. Signing up with a Gmail address alone does not authorize sending.

## One-time administrator setup

1. Open https://console.cloud.google.com/ and choose or create your project.
2. Enable the **Gmail API** in APIs & Services.
3. Configure Google Auth Platform branding, audience, and consent information. For testing, add the Gmail accounts as test users.
4. Configure access to `openid`, `email`, and `https://www.googleapis.com/auth/gmail.send`. No inbox-reading scope is requested.
5. Create an OAuth client of type **Web application**. Add this exact authorized redirect URI for the normal local app:

   `http://127.0.0.1:3001/app/mail`

6. Fill in `backend/.env`:

```env
GMAIL_CLIENT_ID=your_google_oauth_client_id
GMAIL_CLIENT_SECRET=your_google_oauth_client_secret
GMAIL_REDIRECT_URI=http://127.0.0.1:3001/app/mail
GMAIL_TOKEN_ENCRYPTION_KEY=your_64_character_hex_key
```

A random encryption key has already been generated for this installation. Preserve it; do not replace it when adding the client ID/secret. On a new installation generate it with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Keep it private. Back up the key and SQLite database securely together. Changing the key requires users to reconnect Gmail.

7. Stop the existing backend with Ctrl+C, then run `npm run build` and `npm start` from the project folder. Open http://127.0.0.1:3001.

For development on port 5173, register and configure `http://127.0.0.1:5173/app/mail`. The redirect URI must match the origin where users log in because the website session is stored per origin and tab. Use the same tab for authorization. In production, register your exact HTTPS website URL ending in `/app/mail` and update the environment variable. Do not put client secrets or encryption keys in frontend variables.

## Each Gmail user

1. Log in or register on the website with your Gmail address.
2. Open **Email Center**, click **Connect Gmail**, choose that same Google account, and approve sending access.
3. After returning to the website, confirm **Gmail connected** and check the sender email.
4. Select an email template and subscribed contacts, review the message, and send. Each recipient gets a separate personalized email.

The Gmail account must exactly match the website login email (case-insensitive). The application cannot send as another user's mailbox. OAuth state is short-lived, account-bound and single-use; tokens are encrypted at rest. Disconnect Gmail removes the stored authorization from this app. To revoke Google's grant too, remove the application at https://myaccount.google.com/connections.

Gmail sending limits and Google anti-abuse rules apply; this is not unlimited bulk sending. Acceptance does not guarantee inbox delivery. On an unknown result, check Gmail Sent mail before creating a new batch to avoid duplicates. The existing batch ID deduplication applies to both providers.

Google OAuth applications in Testing can have short-lived authorizations, requiring reconnection. Public availability may require Google verification for the sensitive gmail.send scope. Complete Google's production requirements before inviting arbitrary Gmail users.

Gmail connection here enables outbound email only. The existing company IMAP autoresponder remains configured separately.

## Verification

`npm run check` builds and runs offline tests. Live OAuth and delivery require the administrator's client credentials and a user-approved Gmail connection. No actual email is sent by these tests.

Official references:
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/workspace/gmail/api/auth/scopes
- https://developers.google.com/workspace/gmail/api/guides/sending
