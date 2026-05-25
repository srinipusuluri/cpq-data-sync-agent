---
name: setup
description: Interactive wizard that prompts for source/target org aliases, generates a Connected App setup checklist, stores config in ~/.cpq-sync/, and optionally verifies the connections.
command: /cpq-sync:setup
args:
  - name: --verify
    type: flag
    required: false
    description: After saving config, run a live connectivity probe against both orgs.
  - name: --source
    type: string
    required: false
    description: Source org alias (e.g. DEV). If omitted, prompts interactively.
  - name: --target
    type: string
    required: false
    description: Target org alias (e.g. UAT). If omitted, prompts interactively.
agent: org-connector
---

# /cpq-sync:setup

**Purpose:** First-time configuration wizard. Run this before any other cpq-sync command.

## What it does

1. Prompts for the source org alias and target org alias (or reads from args)
2. Checks if `~/.cpq-sync/config.json` already exists and asks before overwriting
3. Creates `~/.cpq-sync/` with permissions `0700`
4. Writes `~/.cpq-sync/config.json` with org entries for source and target
5. Prints the Connected App setup checklist (see `docs/setup.md`)
6. If `--verify` is passed: runs `sf data query "SELECT Id FROM Organization LIMIT 1"` on both orgs and reports connectivity status

## Config written

```json
{
  "orgs": {
    "<SOURCE_ALIAS>": {
      "alias": "<sf-cli-alias>",
      "instanceUrl": "<to-be-filled-after-login>",
      "tokenFile": "~/.cpq-sync/tokens/<SOURCE_ALIAS>.json"
    },
    "<TARGET_ALIAS>": {
      "alias": "<sf-cli-alias>",
      "instanceUrl": "<to-be-filled-after-login>",
      "tokenFile": "~/.cpq-sync/tokens/<TARGET_ALIAS>.json"
    }
  },
  "apiVersion": "66.0"
}
```

## Example usage

```bash
/cpq-sync:setup
/cpq-sync:setup --source DEV --target UAT
/cpq-sync:setup --source DEV --target UAT --verify
```

## Connected App checklist (printed by this command)

See `docs/setup.md` for the full step-by-step guide. The command prints a condensed version:

```
☐ Create Connected App in SOURCE org (Setup → App Manager → New Connected App)
☐ Enable OAuth: callback URL = http://localhost:1717/OauthRedirect
☐ Grant scopes: api, refresh_token, web
☐ Copy Consumer Key → run: sf org login web --alias <source-alias> --client-id <key>
☐ Repeat for TARGET org
☐ Run: /cpq-sync:setup --verify
```
