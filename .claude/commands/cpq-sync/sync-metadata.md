---
name: sync-metadata
description: Deploys metadata changes identified by compare-metadata from source to target. Supports check-only (--dry-run) mode. Backs up target state before deploying.
command: /cpq-sync:sync-metadata
args:
  - name: --source
    type: string
    required: true
    description: Source org alias (e.g. DEV).
  - name: --target
    type: string
    required: true
    description: Target org alias (e.g. UAT).
  - name: --types
    type: string
    required: false
    description: Comma-separated metadata types to sync. Defaults to all types in manifest/package.xml.
  - name: --dry-run
    type: flag
    required: false
    description: Validate the deploy (check-only) without committing changes to the target org.
  - name: --destructive
    type: flag
    required: false
    description: Also deploy destructiveChanges for components present in target but removed from source. Requires explicit confirmation.
agent: sync-orchestrator
---

# /cpq-sync:sync-metadata

**Purpose:** Push metadata changes from source org to target org. Always backs up target state first.

## What it does

1. Authenticates to both orgs via `org-connector`
2. Runs `compare-metadata` to identify added/removed/modified components
3. Backs up current target metadata to `~/.cpq-sync/backups/<ts>/`
4. If `--dry-run`: validates the deploy with `--check-only`, reports test results, makes no changes
5. If not `--dry-run`:
   - Builds a selective `package.xml` containing only changed components
   - Deploys with `RunLocalTests`
   - If `--destructive`: deploys `destructiveChangesPost.xml` in a separate step after confirmation
6. Reports deploy result (component successes/failures, test results)
7. Writes audit log entry

## Dry-run output

```
=== Metadata Sync Dry Run: DEV → UAT ===
Components to deploy: 1
  [MODIFIED] PricebookEntry.LaptopPro_Standard

Deploy validation: PASS (12 tests, 0 failures)
No changes written to target org.
```

## Example usage

```bash
/cpq-sync:sync-metadata --source DEV --target UAT --dry-run
/cpq-sync:sync-metadata --source DEV --target UAT
/cpq-sync:sync-metadata --source DEV --target UAT --types PricebookEntry --destructive
```

## Safety notes

- Always run with `--dry-run` first
- Backup is written before any deploy begins — rollback is possible
- `--destructive` requires user confirmation at runtime; it is never applied automatically
- Profile and PermissionSet changes are stripped from the deploy package automatically
