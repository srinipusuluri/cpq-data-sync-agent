# CPQ Sync — Setup Guide

This guide walks through creating Connected Apps in both source and target Salesforce orgs and configuring the `cpq-sync` plugin.

---

## Prerequisites

- Salesforce CLI (`sf`) installed: `npm install -g @salesforce/cli`
- Node.js ≥ 18
- Admin access to both source and target orgs
- `~/.cpq-sync/` directory (created automatically by `/cpq-sync:setup`)

---

## Step 1 — Create a Connected App in the SOURCE org

1. In the source org, go to **Setup → App Manager → New Connected App**
2. Fill in:
   - **Connected App Name**: `CPQ Sync`
   - **Contact Email**: your email
3. Check **Enable OAuth Settings**
4. Set **Callback URL**: `http://localhost:1717/OauthRedirect`
5. Add **Selected OAuth Scopes**:
   - `Access and manage your data (api)`
   - `Perform requests at any time (refresh_token, offline_access)`
   - `Access the Salesforce org's web UI (web)`
6. Check **Require Secret for Web Server Flow**
7. Click **Save** — wait ~10 minutes for the app to propagate
8. From the Connected App detail page, click **Manage Consumer Details**
9. Copy the **Consumer Key** (Client ID)

### Pre-authorize profiles (recommended)

1. From the Connected App → **Manage** → **Edit Policies**
2. Set **Permitted Users** to `Admin approved users are pre-authorized`
3. Under **Profiles**, add the profile(s) used for the sync service account

### IP relaxation

1. From Connected App → **Manage** → **Edit Policies**
2. Set **IP Relaxation** to `Relax IP restrictions`

---

## Step 2 — Repeat for the TARGET org

Repeat Step 1 in the target sandbox. Use the same Connected App name for clarity. You will get a different Consumer Key.

---

## Step 3 — Authenticate both orgs with SF CLI

```bash
# Authenticate source org (opens browser)
sf org login web \
  --alias DEV \
  --instance-url https://mycompany--dev.sandbox.my.salesforce.com \
  --client-id <source-consumer-key>

# Authenticate target org
sf org login web \
  --alias UAT \
  --instance-url https://mycompany--uat.sandbox.my.salesforce.com \
  --client-id <target-consumer-key>

# Verify both work
sf org display --target-org DEV
sf org display --target-org UAT
```

---

## Step 4 — Run /cpq-sync:setup

```bash
/cpq-sync:setup --source DEV --target UAT --verify
```

This creates `~/.cpq-sync/config.json` and probes both orgs. Expected output:

```
✓ Config written to ~/.cpq-sync/config.json
✓ DEV — connected (user@example.com.dev, API v66.0)
✓ UAT — connected (user@example.com.uat, API v66.0)
Setup complete. Run /cpq-sync:compare-data --source DEV --target UAT --object SBQQ__PriceRule__c to start.
```

---

## Credential storage

### Config file

`~/.cpq-sync/config.json` stores org aliases and instance URLs. It does **not** store tokens or secrets.

```json
{
  "orgs": {
    "DEV": {
      "alias": "DEV",
      "instanceUrl": "https://mycompany--dev.sandbox.my.salesforce.com",
      "tokenFile": "~/.cpq-sync/tokens/DEV.json"
    },
    "UAT": { ... }
  },
  "apiVersion": "66.0"
}
```

File permissions: `0600` (owner read/write only).

### Token storage

OAuth tokens are managed exclusively by the SF CLI credential store (`~/.sf/`). The `cpq-sync` plugin never reads or writes raw tokens — it calls `sf` commands that handle token refresh internally.

### Keychain integration (macOS / Linux)

Where the OS keychain is available, SF CLI stores tokens there. On Linux systems without a keychain daemon, tokens fall back to `~/.sf/credentials.json` with `0600` permissions.

---

## Token refresh strategy

SF CLI automatically refreshes tokens when they expire using the `refresh_token` grant. If a refresh fails (e.g., the Connected App's session policy revoked the refresh token), re-run:

```bash
sf org login web --alias DEV
```

To test connectivity at any time:

```bash
/cpq-sync:setup --verify
```

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|-------------|-----|
| `INVALID_SESSION_ID` | Token expired and refresh failed | Re-run `sf org login web --alias <alias>` |
| `Org not found` | Alias not registered with SF CLI | Re-authenticate with correct `--alias` |
| `INSUFFICIENT_ACCESS` | Profile not pre-authorized | Add profile to Connected App policies |
| `REQUEST_LIMIT_EXCEEDED` | Too many concurrent API calls | Reduce `--objects` scope, retry after 15 min |
| Config file missing | `/cpq-sync:setup` never run | Run `/cpq-sync:setup` |
