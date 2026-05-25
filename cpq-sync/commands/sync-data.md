---
name: sync-data
description: Upserts CPQ records from source to target using Bulk API v2, in dependency order. Runs ID remapping, pre-flight validation, and post-flight FK integrity checks. Supports --dry-run and --bundle filter.
command: /cpq-sync:sync-data
args:
  - name: --source
    type: string
    required: true
    description: Source org alias (e.g. DEV).
  - name: --target
    type: string
    required: true
    description: Target org alias (e.g. UAT).
  - name: --bundle
    type: string
    required: false
    description: Product bundle name to sync (e.g. "Laptop Pro"). Only records related to this bundle are synced. If omitted, syncs all CPQ records.
  - name: --dry-run
    type: flag
    required: false
    description: Show what would be synced without writing to the target org.
  - name: --objects
    type: string
    required: false
    description: Comma-separated list of CPQ API object names to restrict the sync (e.g. SBQQ__PriceRule__c,SBQQ__PriceAction__c).
agent: sync-orchestrator
---

# /cpq-sync:sync-data

**Purpose:** Push CPQ record data from source to target in the correct dependency order, with ID remapping and validation gates.

## What it does

1. Authenticates to both orgs via `org-connector`
2. Runs `validator` pre-flight checks (hardcoded ID scan, required fields, eval order)
3. Runs `id-remapper` on all source records — **blocks if any unresolved IDs remain**
4. If `--dry-run`: prints the sync plan and stops
5. For each object in dependency order:
   a. Apply ID remap to source records
   b. Upsert via Bulk API v2 using external ID field
   c. Capture and log partial failures
   d. Stop if parent records fail (do not orphan children)
6. Runs `validator` post-flight checks (count match, FK integrity)
7. Writes audit log

## Dry-run output

```
=== Data Sync Dry Run: DEV → UAT — Bundle: Laptop Pro ===

Objects to sync (in order):
  1. Product2                    : 1 record  (1 to add, 0 modified)
  2. SBQQ__DiscountSchedule__c   : 1 record  (1 to add)
  3. SBQQ__DiscountTier__c       : 3 records (3 to add)
  4. SBQQ__ProductOptionGroup__c : 1 record  (1 to add)
  5. SBQQ__ProductOption__c      : 3 records (3 to add)
  6. SBQQ__PriceRule__c          : 1 record  (1 to add)
  7. SBQQ__PriceAction__c        : 1 record  (1 to add)

ID REMAP ISSUES — SYNC BLOCKED
  ⚠ SBQQ__PriceAction__c.SBQQ__PricebookEntryId__c
    Source: 01t5e000003zXjmAAE (PricebookEntry)
    Resolve this ID before running without --dry-run.

No changes written to target org.
```

## Example usage

```bash
/cpq-sync:sync-data --source DEV --target UAT --bundle "Laptop Pro" --dry-run
/cpq-sync:sync-data --source DEV --target UAT --bundle "Laptop Pro"
/cpq-sync:sync-data --source DEV --target UAT --objects SBQQ__PriceRule__c,SBQQ__PriceAction__c
```

## Safety notes

- Always run with `--dry-run` first
- Unresolved hardcoded IDs **block** the sync (not just warn) unless `--dry-run` is set
- Partial failures are logged but do not automatically trigger rollback — you are asked
