# Viber AI auto-replies

The app can answer incoming Viber text inquiries with the configured DeepSeek assistant. The Viber bot token and AI key stay on the backend; they are never sent to the browser.

## Required setup

1. Create a Viber bot in the Viber Admin Panel and copy its bot token.
2. Expose the running backend through a public HTTPS URL. The webhook URL must be reachable from Viber, for example:

   `https://marketing.example.com/integrations/viber/webhook`

3. Add these values to `backend/.env`:

   ```env
   VIBER_BOT_TOKEN=your-viber-bot-token
   VIBER_WEBHOOK_URL=https://marketing.example.com/integrations/viber/webhook
   DEEPSEEK_API_KEY=your-deepseek-key
   ```

4. Restart the backend.
5. While logged in, call `POST /integrations/viber/setup` once. This registers the webhook with Viber.

The webhook accepts only Viber requests carrying the configured bot token. Text messages are sent to DeepSeek and the reply is sent back to the same Viber user. Replies are limited to 700 characters. Non-text events are ignored.

The status endpoint is available at `GET /integrations/viber/status` after login. It reports whether the token, webhook URL, and DeepSeek key are configured without exposing their values.
