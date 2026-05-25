---
name: test
description: Runs the bundled validation suite against sample data without connecting to any real Salesforce org. Verifies that the id-remapper, metadata-differ, data-differ, and validator all behave correctly.
command: /cpq-sync:test
args:
  - name: --verbose
    type: flag
    required: false
    description: Print detailed assertion output including passing tests.
agent: null
---

# /cpq-sync:test

**Purpose:** Self-contained plugin validation — no org connection required. Use this to verify the plugin is correctly installed and all core logic works against bundled sample data.

## What it does

Runs `tests/run-validation.sh`, which:

1. Validates all sample data files parse as valid JSON
2. Asserts `id-remapper` detects the hardcoded PricebookEntry ID (`01t5e000003zXjmAAE`) in `sample-data/price-rule.json`
3. Asserts the key prefix `01t` is correctly mapped to `PricebookEntry` with `high` confidence
4. Asserts `metadata-differ` detects the fabricated price drift (2499.00 vs 2299.00) and ignores volatile fields (createdById)
5. Asserts `data-differ` correctly identifies a missing price action record in the mock target
6. Asserts `validator` correctly validates the ID format and infers the object type
7. Asserts the remap output matches `sample-data/expected-remap.json`

## Running directly

```bash
cd cpq-sync
bash tests/run-validation.sh

# Or via npm:
npm test
```

## Expected output (all passing)

```
CPQ Sync Plugin — Validation Suite
=====================================

[0] Sample Data Integrity
  ✓ sample-data/product.json is valid JSON
  ✓ sample-data/options.json is valid JSON
  ✓ sample-data/option-group.json is valid JSON
  ✓ sample-data/price-rule.json is valid JSON
  ✓ sample-data/discount-schedule.json is valid JSON
  ✓ sample-data/expected-remap.json is valid JSON

[1] ID Remapper
  ✓ detects hardcoded PricebookEntry ID in price action
  ✓ infers PricebookEntry type from key prefix 01t
  ✓ reports high confidence for 18-char ID
  ✓ expected-remap.json matches detected findings

[2] Metadata Differ
  ✓ detects unitPrice drift (2499.00 vs 2299.00)
  ✓ ignores volatile fields (createdById, lastModifiedDate)
  ✓ reports identical for matching metadata

[3] Data Differ
  ✓ detects missing price action in target
  ✓ skips system fields in record comparison
  ✓ detects field-level value change

[4] Validator
  ✓ validates 18-char PricebookEntry ID format
  ✓ rejects wrong-length strings
  ✓ rejects IDs with special characters

─────────────────────────────────────────────
All 19 tests passed.
```

## Notes

- Zero real org connections — all data comes from `sample-data/`
- Requires Node.js ≥ 18 in PATH
- No `npm install` needed — uses only Node.js built-ins
