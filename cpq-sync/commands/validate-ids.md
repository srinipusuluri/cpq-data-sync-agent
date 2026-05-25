---
name: validate-ids
description: Scans a CPQ object's records for hardcoded 15/18-char Salesforce IDs, validates their format and key prefix, and optionally checks whether they exist in the target org.
command: /cpq-sync:validate-ids
args:
  - name: --org
    type: string
    required: true
    description: Org alias to scan records from (typically the source org).
  - name: --object
    type: string
    required: true
    description: API name of the CPQ object to scan (e.g. SBQQ__PriceAction__c).
  - name: --field
    type: string
    required: false
    description: Specific field to scan. If omitted, all string fields are scanned.
  - name: --check-target
    type: string
    required: false
    description: Target org alias. If provided, checks whether each found ID exists in the target org.
agent: validator
---

# /cpq-sync:validate-ids

**Purpose:** Audit a CPQ object for hardcoded Salesforce IDs that will break when synced to another org.

## What it does

1. Authenticates to the specified org via `org-connector`
2. Queries all records of the specified object
3. Scans every string field (or the specified field) for 15/18-char SF IDs using `lib/id-remapper.js`
4. For each finding: validates format, infers object type from key prefix
5. If `--check-target` is provided: queries the target org to confirm each ID exists there
6. Reports all findings with severity and recommended action

## Output format

```
=== ID Validation: SBQQ__PriceAction__c (DEV) ===

FINDINGS (1)

  SBQQ__PriceAction__c / Apply Pricebook Entry Override
  Field:   SBQQ__PricebookEntryId__c
  ID:      01t5e000003zXjmAAE
  Type:    PricebookEntry (prefix: 01t, 18-char, HIGH confidence)
  Target:  NOT FOUND in UAT  ← (only shown with --check-target)
  Action:  MANUAL_REVIEW_REQUIRED

SUMMARY
  Records scanned : 1
  Findings        : 1
  Action required : 1
```

## Example usage

```bash
/cpq-sync:validate-ids --org DEV --object SBQQ__PriceAction__c
/cpq-sync:validate-ids --org DEV --object SBQQ__PriceAction__c --field SBQQ__PricebookEntryId__c
/cpq-sync:validate-ids --org DEV --object SBQQ__PriceAction__c --check-target UAT
```

## Notes

- Read-only — no changes are made to any org
- Run this on any CPQ object before syncing for the first time
- Findings with `confidence: "high"` (18-char IDs with known prefix) should always be resolved
- Findings with `confidence: "medium"` (15-char) should be manually reviewed
