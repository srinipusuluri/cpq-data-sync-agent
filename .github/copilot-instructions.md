# GitHub Copilot Instructions — CPQ Sync Plugin

This repository contains a **Salesforce DX project** (`sfdcdev5`) and a **Claude Code plugin** (`cpq-sync/`) that synchronizes Salesforce CPQ metadata and record data between sandbox environments.

---

## Repository layout

```
sfdcdev5/
├── force-app/main/default/     ← Salesforce metadata (Apex, LWC, Aura)
├── cpq-sync/                   ← Claude Code plugin (Node.js, no compilation)
│   ├── .claude-plugin/plugin.json
│   ├── agents/                 ← 6 AI agent definitions (Markdown + YAML frontmatter)
│   ├── skills/                 ← 7 skill knowledge files (progressive disclosure)
│   ├── commands/               ← 7 slash command definitions
│   ├── lib/                    ← Node.js runtime scripts (no external deps beyond jsforce/xml2js)
│   ├── sample-data/            ← CPQ fixture data (Laptop Pro bundle)
│   ├── tests/                  ← Validation harness (run: bash tests/run-validation.sh)
│   └── docs/                   ← Setup guide and HTML reference
├── .claude/
│   ├── agents/                 ← Installed agent files (Claude Code reads from here)
│   └── commands/cpq-sync/      ← Installed slash commands (Claude Code reads from here)
└── .github/
    └── copilot-instructions.md ← This file
```

---

## CPQ Sync plugin — what it does

Synchronizes Salesforce CPQ configuration (products, price rules, discount schedules, options) between org environments (e.g. DEV → UAT). Key capabilities:

- **Hardcoded ID detection** — scans every record field for embedded 15/18-char Salesforce IDs that silently break when moved to another org
- **Metadata XML diffing** — normalizes and compares XML (strips `createdById`, `lastModifiedDate`) to surface only real changes
- **Field-level data diff** — compares SOQL results, skips system and formula fields, deep-diffs JSON blobs
- **Dependency-aware sync** — upserts in FK-safe order: Product2 → DiscountSchedule → Options → PriceRule → PriceAction
- **Audit logging** — all writes go through `lib/audit-logger.js` → `~/.cpq-sync/logs/`

---

## Agent definitions (agents/)

Each file is a Markdown document with YAML frontmatter consumed by the Claude Agent SDK.

| Agent | File | Role |
|-------|------|------|
| `org-connector` | `cpq-sync-org-connector.md` | Auth + session lifecycle for source/target orgs |
| `metadata-differ` | `cpq-sync-metadata-differ.md` | Retrieve + normalize + diff metadata XML |
| `data-differ` | `cpq-sync-data-differ.md` | SOQL queries + field-level data diff |
| `id-remapper` | `cpq-sync-id-remapper.md` | Detect and resolve hardcoded SF IDs |
| `sync-orchestrator` | `cpq-sync-sync-orchestrator.md` | Pipeline coordinator, rollback, audit |
| `validator` | `cpq-sync-validator.md` | Pre/post-flight validation checks |

Agent frontmatter format:
```yaml
---
name: agent-name
description: One-line description used for agent selection
model: claude-sonnet-4-6
tools: [Bash, Read, Write]
skills: [skill-name-1, skill-name-2]
---
```

---

## Skill definitions (skills/)

Each skill has a `SKILL.md` (lightweight summary, loaded first) and a `reference/` directory (deeper docs loaded on demand).

| Skill | Purpose |
|-------|---------|
| `cpq-object-model` | CPQ object graph, insertion order, external ID conventions |
| `metadata-compare` | XML normalization rules, diff output shape |
| `data-compare` | Field skip lists, JSON deep-diff, null delta handling |
| `id-remap` | ID detection regex, key prefix → object type table |
| `sync-data` | Bulk API v2 upsert, retry logic, partial failure recovery |
| `sync-metadata` | SF CLI deploy patterns, check-only, destructive changes |
| `validate-id` | ID format check, type-check, existence check |

---

## Slash commands (commands/)

Installed to `.claude/commands/cpq-sync/` for Claude Code discovery.

| Command | What it does |
|---------|-------------|
| `/cpq-sync:setup` | Configure orgs, write `~/.cpq-sync/config.json` |
| `/cpq-sync:compare-metadata` | Diff metadata XML between orgs |
| `/cpq-sync:compare-data` | Field-level data diff for a CPQ object |
| `/cpq-sync:sync-metadata` | Deploy metadata changes (supports `--dry-run`) |
| `/cpq-sync:sync-data` | Upsert CPQ records in dependency order |
| `/cpq-sync:validate-ids` | Scan for hardcoded IDs in a CPQ object |
| `/cpq-sync:test` | Run 19 bundled tests against sample-data (no org needed) |

---

## lib/ scripts — runtime logic

| File | Exports |
|------|---------|
| `lib/id-remapper.js` | `detectHardcodedIds(obj)`, `remapIds(findings, map)` |
| `lib/metadata-differ.js` | `normalizeXml(str)`, `diffMetadata(src, tgt, name)`, `diffMetadataSets(srcMap, tgtMap)` |
| `lib/data-differ.js` | `diffRecords(src, tgt)`, `diffRecordSets(srcArr, tgtArr, matchField)` |
| `lib/validator.js` | `validateIdFormat(id)`, `validateRecordSet(records, schema)` |
| `lib/audit-logger.js` | `info(op, payload)`, `warn(op, payload)`, `error(op, payload)`, `write(op, payload)` |
| `lib/mock-sf.js` | Zero-org mock layer backed by `sample-data/` for testing |

---

## Coding conventions

- **No real org connections** in `lib/` scripts — all SF API calls are in agent definitions
- **All writes** go through `lib/audit-logger.js` — never `fs.writeFile` directly
- **System fields** (`CreatedById`, `LastModifiedDate`, etc.) are always skipped in data comparisons
- **Volatile XML fields** (`createdById`, `systemModstamp`, etc.) are stripped before metadata comparison
- **External ID upsert** — never insert/update directly; always use `SBQQ__ExternalId__c` as the match key
- **Hardcoded IDs block sync** — if `id-remapper` finds unresolved IDs, sync is blocked unless `--dry-run`

---

## Salesforce DX conventions (force-app/)

- API version: **66.0**
- Default target org alias: `sfdc4`
- Package directory: `force-app/`
- Linting: ESLint with `@salesforce/eslint-config-lwc` for LWC, `@salesforce/eslint-plugin-aura` for Aura
- Formatting: Prettier with `prettier-plugin-apex` and `@prettier/plugin-xml`
- Tests: Jest via `@salesforce/sfdx-lwc-jest` for LWC unit tests
- Pre-commit: Husky → lint-staged (Prettier + ESLint + Jest on changed files)

---

## Running the plugin tests

```bash
cd cpq-sync
bash tests/run-validation.sh   # or: npm test
```

Requires Node.js ≥ 18. Zero real org connections — uses `sample-data/` only. All 19 tests should pass.
