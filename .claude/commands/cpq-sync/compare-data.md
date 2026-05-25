---
name: compare-data
description: Queries a CPQ object from source and target orgs and produces a field-level diff. Skips system and formula fields. Reports hardcoded IDs found in source records.
command: /cpq-sync:compare-data
args:
  - name: --source
    type: string
    required: true
    description: Source org alias (e.g. DEV).
  - name: --target
    type: string
    required: true
    description: Target org alias (e.g. UAT).
  - name: --object
    type: string
    required: true
    description: API name of the CPQ object to compare (e.g. SBQQ__PriceRule__c).
  - name: --where
    type: string
    required: false
    description: SOQL WHERE clause to filter records (e.g. "SBQQ__Active__c = true").
  - name: --match-field
    type: string
    required: false
    description: Field to use for record matching. Defaults to SBQQ__ExternalId__c, falls back to Name.
  - name: --output
    type: string
    required: false
    description: Path to write the JSON diff report. Defaults to ~/.cpq-sync/reports/data-diff-<object>-<ts>.json.
agent: data-differ
---

# /cpq-sync:compare-data

**Purpose:** Non-destructive data comparison for a single CPQ object. Reveals field-level drift and flags hardcoded IDs.

## What it does

1. Authenticates to both orgs via `org-connector` agent
2. Queries the specified object from both orgs (all non-system, non-formula fields)
3. Matches records by `--match-field` (default: `SBQQ__ExternalId__c`)
4. Runs field-level diff (deep-diffs JSON fields, skips formula fields)
5. Runs `id-remapper` scan on source records to surface hardcoded IDs
6. Prints diff summary and hardcoded ID warnings to console
7. Writes JSON report to output path

## Output format

Console:
```
=== Data Comparison: SBQQ__PriceRule__c DEV → UAT ===
Match field: SBQQ__ExternalId__c

IDENTICAL (1): PRICE-RULE-LAPTOP-VOL-001
ADDED     (0)
REMOVED   (0)
MODIFIED  (0)

HARDCODED ID WARNINGS (1)
  ⚠ SBQQ__PriceAction__c.SBQQ__PricebookEntryId__c
    ID: 01t5e000003zXjmAAE (PricebookEntry, 18-char, high confidence)
    Status: NOT FOUND in target — manual resolution required
```

## Example usage

```bash
/cpq-sync:compare-data --source DEV --target UAT --object SBQQ__PriceRule__c
/cpq-sync:compare-data --source DEV --target UAT --object SBQQ__PriceAction__c --where "SBQQ__Active__c = true"
/cpq-sync:compare-data --source DEV --target UAT --object Product2 --match-field ProductCode
```

## Notes

- Read-only — no changes are made to any org
- Paginated automatically for objects with > 200 records
- Hardcoded ID warnings are CRITICAL — resolve them before running `/cpq-sync:sync-data`
