# CPQ Data Sync Agent

> A Claude Code plugin that synchronizes Salesforce CPQ metadata and record data between sandbox environments — with hardcoded ID detection, dependency-aware upsert, and full audit logging.

---

## Live Reference

View the interactive capability reference:
**[cpq-sync/docs/index.html](cpq-sync/docs/index.html)** — open locally or via GitHub Pages

---

## What It Does

Moving Salesforce CPQ configuration (products, price rules, discount schedules, bundle options) between orgs (DEV → UAT → Prod) is error-prone. The most common failure mode: **hardcoded Salesforce IDs** embedded in formula fields or text columns that silently point to wrong records after a migration.

This plugin automates the safe parts and blocks on the unsafe ones:

| Capability | How |
|-----------|-----|
| Detect hardcoded IDs | Regex scan for 15/18-char SF IDs in every string field |
| Infer object type | Key prefix table (`01t` = PricebookEntry, `0Qh` = PriceRule, …) |
| Diff metadata XML | Normalize (strip `createdById`, `lastModifiedDate`), then compare |
| Field-level data diff | SOQL query both orgs, skip system/formula fields, deep-diff JSON |
| Dependency-ordered sync | Product2 → DiscountSchedule → Options → PriceRule → PriceAction |
| Dry-run preview | Full plan output with no writes to any org |
| Audit logging | Every write → `~/.cpq-sync/logs/cpq-sync-YYYY-MM-DD.jsonl` |

---

## Quick Start

```bash
# 1. First-time setup (creates ~/.cpq-sync/config.json)
/cpq-sync:setup --source DEV --target UAT --verify

# 2. See what metadata is out of sync
/cpq-sync:compare-metadata --source DEV --target UAT

# 3. Check data drift for a specific CPQ object
/cpq-sync:compare-data --source DEV --target UAT --object SBQQ__PriceAction__c

# 4. Scan for hardcoded IDs before touching anything
/cpq-sync:validate-ids --org DEV --object SBQQ__PriceAction__c --check-target UAT

# 5. Dry-run a full bundle sync
/cpq-sync:sync-data --source DEV --target UAT --bundle "Laptop Pro" --dry-run

# 6. Self-test (no org connection needed)
/cpq-sync:test
```

---

## Plugin Architecture

```
cpq-sync/
├── .claude-plugin/plugin.json      ← Manifest (agents, skills, commands registry)
├── agents/                         ← 6 AI sub-agents (YAML frontmatter + instructions)
│   ├── org-connector               ← Auth + session lifecycle
│   ├── metadata-differ             ← XML retrieve, normalize, diff
│   ├── data-differ                 ← SOQL query, field-level diff
│   ├── id-remapper                 ← Detect + resolve hardcoded IDs
│   ├── sync-orchestrator           ← Pipeline coordinator, rollback, audit
│   └── validator                   ← Pre/post-flight checks
├── skills/                         ← 7 knowledge files (progressive disclosure)
│   ├── cpq-object-model            ← Dependency graph, insertion order, pitfalls
│   ├── metadata-compare            ← XML normalization rules
│   ├── data-compare                ← Field skip lists, JSON deep-diff
│   ├── id-remap                    ← Detection regex, key prefix table
│   ├── sync-data                   ← Bulk API v2 patterns, retry logic
│   ├── sync-metadata               ← SF CLI deploy patterns
│   └── validate-id                 ← Format check, type-check, existence
├── commands/                       ← 7 slash command definitions
├── lib/                            ← Node.js runtime scripts (zero compilation)
│   ├── id-remapper.js
│   ├── metadata-differ.js
│   ├── data-differ.js
│   ├── validator.js
│   ├── audit-logger.js
│   └── mock-sf.js
├── sample-data/                    ← "Laptop Pro" bundle fixtures
│   └── price-rule.json             ← Contains HARDCODED ID 01t5e000003zXjmAAE ⚠
├── docs/
│   ├── index.html                  ← Interactive capability reference
│   └── setup.md                    ← Connected App setup guide
└── tests/
    ├── assertions.js               ← 19 Node.js assertions
    └── run-validation.sh           ← Test harness
```

### Pipeline (10 stages)

```
1. org-connector     →  Authenticate to source + target
2. validator         →  Pre-flight: ID scan, required fields, eval order
3. id-remapper       →  Build source→target ID remap map
4. metadata-differ   →  Retrieve + normalize + diff XML  [if --types given]
5. data-differ       →  SOQL query + field-level diff
6. ── DRY-RUN STOP ──→  Print plan, exit (if --dry-run)
7. sync-metadata     →  Deploy metadata changes
8. sync-data         →  Bulk API v2 upsert in dependency order
9. validator         →  Post-flight: count match, FK integrity
10. audit-log        →  Write JSONL run summary
```

---

## Slash Commands

| Command | Args | What it does |
|---------|------|-------------|
| `/cpq-sync:setup` | `--source --target --verify` | Configure orgs + Connected App checklist |
| `/cpq-sync:compare-metadata` | `--source --target --types` | Diff metadata XML between orgs |
| `/cpq-sync:compare-data` | `--source --target --object --where` | Field-level data drift report |
| `/cpq-sync:sync-metadata` | `--source --target --dry-run --destructive` | Deploy metadata changes |
| `/cpq-sync:sync-data` | `--source --target --bundle --dry-run` | Upsert CPQ records |
| `/cpq-sync:validate-ids` | `--org --object --check-target` | Scan for hardcoded IDs |
| `/cpq-sync:test` | — | Run 19 bundled tests (no org needed) |

---

## CPQ Object Insertion Order

| # | Object | Depends on | External ID |
|---|--------|-----------|-------------|
| 1 | `Product2` | — | `ProductCode` |
| 2 | `SBQQ__DiscountSchedule__c` | — | `SBQQ__ExternalId__c` |
| 3 | `SBQQ__DiscountTier__c` | DiscountSchedule | `SBQQ__ExternalId__c` |
| 4 | `SBQQ__ProductOptionGroup__c` | Product2 | `SBQQ__ExternalId__c` |
| 5 | `SBQQ__ProductOption__c` | Product2, OptionGroup | `SBQQ__ExternalId__c` |
| 6 | `SBQQ__PriceRule__c` | Product2 (optional) | `SBQQ__ExternalId__c` |
| 7 | `SBQQ__PriceCondition__c` | PriceRule | `SBQQ__ExternalId__c` |
| 8 | `SBQQ__PriceAction__c` | PriceRule | `SBQQ__ExternalId__c` |

---

## ID Remapper — Key Prefix Table

| Prefix | Object |
|--------|--------|
| `01t` | PricebookEntry |
| `01s` | Product2 |
| `0Qh` | SBQQ__PriceRule__c |
| `0Qi` | SBQQ__PriceAction__c |
| `a0Q` | SBQQ__ProductOption__c |
| `a0R` | SBQQ__DiscountSchedule__c |
| `a0S` | SBQQ__ProductOptionGroup__c |
| `a0T` | SBQQ__DiscountTier__c |

18-char IDs (high confidence) are detected by regex and validated against this table. 15-char IDs flagged as medium confidence.

---

## Running the Tests

```bash
cd cpq-sync
bash tests/run-validation.sh
```

Requires Node.js ≥ 18. No org connection, no `npm install`.

```
CPQ Sync Plugin — Validation Suite
=====================================
[0] Sample Data Integrity      6 / 6  ✓
[1] ID Remapper                5 / 5  ✓
[2] Metadata Differ            5 / 5  ✓
[3] Data Differ                5 / 5  ✓
[4] Validator                  4 / 4  ✓
─────────────────────────────────────────────
All 19 tests passed.
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| AI agents | Claude Sonnet 4.6 (via Claude Code) |
| SF API access | `@salesforce/cli` (sf) + jsforce |
| Data sync | Salesforce Bulk API v2 |
| XML processing | xml2js |
| Runtime | Node.js ≥ 18 (no build step) |
| Credentials | SF CLI credential store (OS keychain) |
| Salesforce DX | API version 66.0 |

---

## Setup

See [cpq-sync/docs/setup.md](cpq-sync/docs/setup.md) for the Connected App creation walkthrough (both orgs), OAuth configuration, token refresh, and troubleshooting.

---

## Contributing

1. Edit source files in `cpq-sync/agents/`, `cpq-sync/skills/`, or `cpq-sync/lib/`
2. Run `bash cpq-sync/tests/run-validation.sh` — all 19 tests must pass
3. Copy updated files to `.claude/agents/` and `.claude/commands/cpq-sync/` for Claude Code discovery

---

<div align="center">

Prepared by **[Srinivasa Pusuluri](https://www.linkedin.com/in/pusulurisrinivasa/)**  
Salesforce Architect &amp; Claude Code Plugin Developer

</div>
