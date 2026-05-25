# Skill: sync-data

**What:** Patterns for upserting CPQ records into a target Salesforce org using Bulk API v2, with dependency ordering, partial-failure recovery, and dry-run support.

**When to use:** When the `sync-orchestrator` agent needs to push data changes to the target org after diffing and ID remapping are complete.

---

## Dependency order

Always upsert in the order defined in `cpq-object-model` skill. Never upsert a child before its parent has been confirmed present in target.

## Upsert strategy

Use **external ID upsert** (not insert or update):
```bash
sf data upsert bulk \
  --sobject SBQQ__PriceRule__c \
  --file /tmp/price-rules.csv \
  --external-id-field SBQQ__ExternalId__c \
  --target-org <target-alias> \
  --wait 10
```

For `Product2`, use `ProductCode` as the external ID field.

## Dry-run mode

In dry-run, skip the actual upsert. Instead:
1. Log what *would* be upserted: object type, count, external IDs
2. Run ID remap and report any `targetId: null` findings
3. Write a preview report to `~/.cpq-sync/logs/dry-run-<ts>.json`

Never write to the target org in dry-run mode.

## Partial failure handling

Bulk API v2 returns per-row success/failure. On partial failure:
1. Log failed rows with `sf_id`, `error`, and source record to the audit log
2. Mark the batch as `PARTIAL_SUCCESS`
3. Do NOT proceed to child objects of failed parent records
4. Report a list of skipped children so the user can retry

## Retry logic

On transient failures (UNABLE_TO_LOCK_ROW, REQUEST_LIMIT_EXCEEDED):
- Retry up to 3 times
- Backoff: 2s, 5s, 15s
- On third failure, abort and log `SYNC_ABORTED`

## Deeper reference

- [Bulk API v2 patterns](reference/bulk-api.md) — CSV formatting, job state polling, concurrent job limits
