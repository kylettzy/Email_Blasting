# Personal Mobile SMS Gateway (100% Free - Your Own Number)

Visible Marketing allows you to send SMS broadcasts using your **own mobile phone number and SIM card**.

Unlike Twilio, Vonage, or other paid SMS providers that charge monthly fees, carrier registration surcharges, and per-message rates, this setup connects directly to your personal Android smartphone over your local Wi-Fi network.

---

## Why Use Your Own Phone?

1. **Zero Provider Fees**: Uses the unlimited SMS plan or existing promo on your personal or company SIM card.
2. **Real Mobile Number**: Recipients receive messages directly from your personal or business phone number (not an anonymous shortcode or foreign number).
3. **Incoming Replies on Your Phone**: When customers reply to your SMS blast, their texts arrive straight in your normal mobile phone's Messages app.
4. **No API Credit Cards**: No account signups, credit card requirements, or carrier approval waits.

---

## Quick Setup (Under 3 Minutes)

### Step 1: Install the Free Android SMS Gateway App
On your Android phone, install the free, open-source **Android SMS Gateway** by Capcom6:
- **Download APK from GitHub**: [https://github.com/capcom6/android-sms-gateway/releases](https://github.com/capcom6/android-sms-gateway/releases)
- Or install via **Google Play**: Search for `Android SMS Gateway` (or F-Droid).

### Step 2: Enable Local Server on Your Phone
1. Open the **SMS Gateway** app on your phone.
2. Grant SMS permissions when prompted.
3. Open **Settings** inside the app and switch **Local Server** to **ON** (or Active).
4. The app screen will display:
   - Your Phone's Local Address: e.g. `http://192.168.1.45:8080/message`
   - Your Login & Password (or authorization token)
5. Keep your phone connected to the **same Wi-Fi network** as your Visible Marketing computer (or use your phone's Wi-Fi hotspot).

### Step 3: Connect in Visible Marketing
1. Navigate to **SMS Broadcast** (`/app/sms`) in Visible Marketing.
2. Click **Gateway Settings & Setup Guide**.
3. Paste your phone's address into **Phone Gateway URL**:
   ```
   http://192.168.1.45:8080/message
   ```
4. Enter your token or credentials (`username:password`).
5. Click **Test Gateway Connection** to verify that Visible Marketing can talk to your phone.
6. Once connected, toggle off **Simulated Mode** to send live messages through your phone's SIM card!

---

## Anti-Spam & Carrier Protection (Pacing Delay)

Mobile network carriers monitor rapid bursts of outbound texts. To prevent your SIM card from being flagged or throttled:
- Visible Marketing includes an automated **Pacing Delay** (default: `3 seconds`).
- During an SMS blast, each text is dispatched with a steady cadence (e.g. 1 text every 3 to 5 seconds).
- This mimics natural sending behavior and protects your SIM service.

---

## Safe Simulation & Testing

- **Simulated Mode**: Enabled by default so you can test message templates, audience filters, and merge tags (`{{firstName}}`, `{{company}}`, etc.) completely risk-free.
- **Send Test SMS**: Send a single test message directly to your own phone number before broadcasting to your contacts.
