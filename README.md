# Sagar — ABAP QGA Copilot Extension Backend

A lightweight Node.js backend for the **Sagar SAP ABAP Quality Gate Assistant** GitHub Copilot Extension.
Uses GitHub's **built-in Copilot AI** — no external API key required.

---

## 🗂️ Project Structure

```
sagar-abap-agent/
├── src/
│   ├── server.js    ← Express server + Copilot webhook endpoint
│   ├── copilot.js   ← Calls GitHub Copilot LLM API & streams response
│   └── auth.js      ← Verifies GitHub webhook signatures
├── .env.example     ← Copy to .env and fill in your secret
├── package.json
└── .gitignore
```

---

## How It Works

```
User types in Copilot Chat
        ↓
GitHub sends POST request to your Railway server
        ↓
server.js verifies the signature (auth.js)
        ↓
copilot.js forwards the conversation to GitHub's Copilot LLM API
(using the token GitHub already sent — no API key needed!)
        ↓
Streams the ABAP response back to the user
```

---

## 🚀 Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy env file
cp .env.example .env
# Edit .env — only GITHUB_WEBHOOK_SECRET is needed

# 3. Run locally
npm run dev
```

---

## ☁️ Deploy to Railway

1. Push this folder to a **GitHub repo**
2. Go to [railway.app](https://railway.app) → **New Project** → Deploy from GitHub
3. Select your repo — Railway auto-detects Node.js
4. Go to **Variables** tab → add:
   - `GITHUB_WEBHOOK_SECRET` — from your GitHub App → General → Client Secret
5. Railway gives you a public URL like:
   `https://sagar-abap-agent.up.railway.app`

---

## 🔧 GitHub App Configuration

In your GitHub App settings, set ALL three URLs to your Railway URL:

| Field | Value |
|-------|-------|
| Callback URL | `https://your-railway-url.up.railway.app` |
| Webhook URL | `https://your-railway-url.up.railway.app` |
| Copilot → Agent URL | `https://your-railway-url.up.railway.app` |

---

## ✅ No API Key Needed!

GitHub Copilot automatically sends a short-lived token with every request.
Your server extracts it from the `x-github-token` header and uses it to call
GitHub's own LLM API (`gpt-4o`). Zero extra cost, zero extra credentials.
