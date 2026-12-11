# Visible Marketing

Futuristic email marketing and automation command center featuring high-deliverability dispatch (EngineMailer & Gmail OAuth), automated incoming email acknowledgements, and multimodal AI generation (DeepSeek V3 chat & fal.ai FLUX/Wan media synthesis).

---

## Quick Start

```powershell
cd C:\Users\VTIC-CTO\Desktop\visible-marketing
npm run setup        # 1. Install dependencies & initialize backend/.env
npm run build        # 2. Compile backend & frontend for production
npm start            # 3. Start the server
```

Open **http://127.0.0.1:3001** in your browser → Register a new account or Log in.

> **Note:** Always run `npm run setup` before `npm run build`. If the build fails with "Cannot find module" errors, it means dependencies are missing — re-run `npm run setup` to fix it.

---

## Step-by-Step Local Setup & Execution Guide

Follow these steps to run the platform locally on your machine.

### Prerequisites

1. **Node.js 24 LTS**:
   - Check your installed version:
     ```powershell
     node -v
     ```
   - Must be Node.js 24 (`v24.x.x`). Download from [nodejs.org](https://nodejs.org/) if needed.
2. **Supported OS**: Windows 10/11, macOS, or Linux.
3. **Database**: Built-in SQLite is included automatically (`backend/email_marketing.db`); no separate database installation required.

---

### Step 1: Open Terminal in Project Root

Open PowerShell, Command Prompt, or your preferred terminal and navigate to the project directory:

```powershell
cd C:\Users\VTIC-CTO\Desktop\visible-marketing
```

---

### Step 2: Run Initial Setup (Dependencies & Environment)

Run the automated setup script:

```powershell
npm run setup
```

**What this does:**
- Verifies ports `3000` and `5173` are clear.
- Runs `npm ci` for both the NestJS `backend` and Vite React `frontend` using locked dependencies.
- Automatically initializes `backend/.env` from template with a cryptographically secure, auto-generated `JWT_SECRET` (preserves your existing `.env` if already configured).

---

### Step 3: (Optional) Configure Integration & AI Keys

If you want to use the AI Studio, Gmail sending, or EngineMailer, open and edit `backend/.env`:

```env
# AI Studio (Ollama/DeepSeek Chat + fal.ai Image/Video Generation)
DEEPSEEK_API_KEY=your_deepseek_api_key
DEEPSEEK_MODEL=deepseek-flash
# Optional free local chat provider (takes priority over DeepSeek)
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2
# Local free video generation through ComfyUI + AnimateDiff
COMFYUI_URL=http://127.0.0.1:8188
FAL_KEY=your_fal_api_key

# EngineMailer Sending (VTIC / Domain Mail)
ENGINEMAILER_API_KEY=your_enginemailer_api_key
ENGINEMAILER_SENDER_EMAIL=your_verified_sender@vtic.ph
ENGINEMAILER_DOMAIN_VERIFIED=true

# Optional IMAP Autoresponder
AUTOREPLY_ENABLED=false
IMAP_HOST=mail.yourdomain.com
IMAP_PORT=993
IMAP_USER=your_inbox@yourdomain.com
IMAP_PASSWORD=your_mailbox_password
```

* Obtain AI keys from [DeepSeek](https://platform.deepseek.com/api_keys) and [fal.ai](https://fal.ai/dashboard/keys).
* For Gmail personal accounts, see [GMAIL_SETUP.md](GMAIL_SETUP.md) for Google OAuth credentials.

---

### Step 4: Build Both Frontend & Backend

Compile the NestJS backend and the Vite frontend:

```powershell
npm run build
```

This compiles:
- Backend: `backend/dist/`
- Frontend: `frontend/dist/`

---

### Step 5: Start the Platform Locally

Choose either **Production-Style Server (Recommended)** or **Development Mode**:

#### Option A: Production Server (Single Port - Recommended)

Runs the unified backend, serving the REST API and the frontend from port `3000`:

```powershell
npm start
```

* **URL:** [http://127.0.0.1:3001](http://127.0.0.1:3001)
* Keep the terminal running.
* Press `Ctrl + C` in the terminal to stop the server.

#### Option B: Development Server (Hot-Reloading)

Runs both backend and frontend development servers concurrently with live hot-reloading:

```powershell
npm run dev
```

* **Frontend Dev URL:** [http://127.0.0.1:5173](http://127.0.0.1:5173)
* **Backend API URL:** [http://127.0.0.1:3001](http://127.0.0.1:3001) (requests are automatically proxied from Vite to the API).

---

### Step 6: Log In or Register an Operator Account

1. Open your browser and go to:
   ```text
   http://127.0.0.1:3001
   ```
2. Click **Access Operator Terminal** (`/login`) to sign in with an existing account, or click **Initialize New Account** (`/register`) to create your local credentials.
3. Once authenticated, you will enter the **Marketing Command Center** (`/app/contacts`), where you can:
   - Ingest contacts via CSV.
   - Build campaigns and create reusable email templates.
   - Send email blasts from **Email Center** (`/app/mail`).
   - Generate AI text copy, images, and videos in **AI Studio** (`/app/ai`).

---

## Helpful Commands & Troubleshooting

### Useful NPM Commands

| Command | Purpose |
| :--- | :--- |
| `npm run setup` | Installs locked dependencies for both frontend and backend; creates `backend/.env` if missing. |
| `npm run build` | Builds both the backend and frontend for production. |
| `npm start` | Starts the unified server at `http://127.0.0.1:3001`. |
| `npm run dev` | Starts concurrent dev servers with hot reloading (`http://127.0.0.1:5173`). |
| `npm run check` | Runs full verification: build, frontend oxlint check, and offline integration test suites. |
| `npm run backup` | Creates a timestamped SQLite database snapshot in `backups/`. |

### Troubleshooting Port Conflicts

If port `3000` is already in use by another process:

```powershell
# Find the PID listening on port 3000
netstat -ano | Select-String ':3000'

# Stop the process (replace <PID> with the actual process ID)
Stop-Process -Id <PID> -Force

# Start the server again
npm start
```

### Full Verification Check

To verify all test suites and builds locally without sending real emails or consuming paid API credits:

```powershell
npm run check
```

---

## Architecture & Integration Notes

- **Database**: Local shared SQLite stored at `backend/email_marketing.db`.
- **Email Sending**:
  - Domain accounts (`@vtic.ph`) send via EngineMailer REST API v2.
  - Personal accounts (`@gmail.com`) send via connected Google OAuth tokens.
  - Each recipient receives an individual email with personalized merge tags.
- **Personal Mobile SMS Gateway (100% Free - Your Own Number)**:
  - Turn your Android phone into an automated SMS gateway using free open-source software (no Twilio/Vonage or monthly provider fees).
  - Uses your personal mobile phone number and cellular SIM plan/unlimited SMS.
  - Safe anti-spam pacing delay (default 3s) protects SIM card from carrier throttling.
  - Interactive SMS Campaign Composer with live GSM-7/Unicode segment counter and merge tags (`{{firstName}}`, etc.).
  - Complete step-by-step instructions in [SMS_SETUP.md](SMS_SETUP.md).
- **AI Studio**:
  - Text prompts & copywriting: DeepSeek V3.
  - Generative images: fal.ai FLUX.1 Schnell.
  - Generative video: fal.ai Wan 2.2 Turbo (480p).
  - Quick commands: `/image <prompt>` and `/video <prompt>` execute directly when `FAL_KEY` is present.
- **For Deployment & Migration**: See [DEPLOYMENT.md](DEPLOYMENT.md) and [LOCAL_INSTALL.md](LOCAL_INSTALL.md).
# Windows desktop application

Build the downloadable Windows installer with:

```powershell
npm run desktop:build
```

The signed-ready NSIS installer is created in `release/` and a web-download copy is published to `frontend/dist/downloads/Visible-Marketing-Setup.exe`. The logged-in navigation links to that file. Desktop data is stored in the current Windows user's AppData folder; `.env`, API keys, the website database, and backups are excluded from the installer.

---

## Troubleshooting

### SQLite `DriverPackageNotInstalledError` on `npm start`

If `npm start` fails with:

```text
DriverPackageNotInstalledError: SQLite package has not been found installed. Please run "npm install sqlite3".
```

This usually means `backend/node_modules/sqlite3` is installed, but its native binary (`node_sqlite3.node`) was not downloaded because npm blocked install scripts.

Run `prebuild-install` directly in `backend/node_modules/sqlite3` to fetch the prebuilt N-API binary:

```powershell
cd backend\node_modules\sqlite3
..\..\node_modules\.bin\prebuild-install.cmd -r napi
```

Then return to the project root and verify `sqlite3` loads:

```powershell
cd ..\..\..
node -e "require('./backend/node_modules/sqlite3')"
```

Once that exits without errors, run `npm start` again.

