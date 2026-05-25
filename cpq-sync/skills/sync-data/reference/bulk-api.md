# Bulk API v2 — Full Reference

## CSV formatting requirements

Bulk API v2 expects RFC 4180 CSV:
- Header row with exact API field names
- Null values: empty cell (not the string "null")
- Boolean: `true`/`false` (lowercase)
- DateTime: ISO 8601 `2024-01-15T10:30:00.000Z`
- Currency: numeric without currency symbol

```js
function recordsToCsv(records, fields) {
  const header = fields.join(',');
  const rows = records.map(r =>
    fields.map(f => {
      const v = r[f];
      if (v === null || v === undefined) return '';
      if (typeof v === 'string' && (v.includes(',') || v.includes('"') || v.includes('\n'))) {
        return `"${v.replace(/"/g, '""')}"`;
      }
      return String(v);
    }).join(',')
  );
  return [header, ...rows].join('\n');
}
```

## Job state polling

Bulk API v2 jobs are async. Poll until terminal state:

```
Queued → InProgress → JobComplete | Failed | Aborted
```

Poll interval: 2s initial, double each time up to 30s max. Terminal states: `JobComplete`, `Failed`, `Aborted`.

```bash
sf data query --query "SELECT Id, State, NumberRecordsProcessed, NumberRecordsFailed \
  FROM AsyncApexJob WHERE Id = '<jobId>'" --target-org <alias> --json
```

## Concurrent job limits

Salesforce allows a maximum of **5 concurrent Bulk API v2 jobs per org**. If you hit the limit:
1. Wait for one of the existing jobs to reach a terminal state
2. Retry after 10s

## Partial success handling

Retrieve failed records from the job results:
```bash
sf data bulk results --job-id <jobId> --target-org <alias>
```

Parse the `sf__Error` column for per-row failure reasons. Common CPQ errors:
- `FIELD_INTEGRITY_EXCEPTION` — FK doesn't exist in target → remap failure
- `DUPLICATE_VALUE` — external ID already exists (safe to ignore if idempotent upsert)
- `STRING_TOO_LONG` — field value exceeds target field length (check field metadata)

## Chunk sizing

Split large datasets into chunks of **10,000 records** per job. Larger chunks increase memory pressure on SF's job processing layer.

## Upsert vs insert decision

- If the external ID field is populated on all records → upsert
- If any record is missing the external ID → insert only that record, then capture the new Id for child FK references
