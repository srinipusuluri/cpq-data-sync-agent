# Skill: id-remap

**What:** Detects hardcoded 15/18-character Salesforce IDs embedded in field values, infers their object type from the key prefix, and builds a source→target remap map via external ID or name lookup.

**When to use:** Always run before syncing any CPQ data from source to target. Hardcoded IDs in formula fields, JSON blobs, and lookup fields will silently point to wrong (or nonexistent) records in the target org.

---

## Detection

Scan every string field value with:
```js
// 18-char (high confidence)
/\b([A-Za-z0-9]{18})\b/g

// 15-char (medium confidence — subset of 18-char regex, de-duped)
/\b([A-Za-z0-9]{15})\b/g
```

Then confirm it's a real SF ID by checking the first 3 chars against known key prefixes.

## Key prefix table (CPQ-relevant)

| Prefix | Object |
|--------|--------|
| `01s`  | Product2 |
| `01t`  | PricebookEntry |
| `0Qh`  | SBQQ__PriceRule__c |
| `0Qi`  | SBQQ__PriceAction__c |
| `a0Q`  | SBQQ__ProductOption__c |
| `a0R`  | SBQQ__DiscountSchedule__c |
| `a0T`  | SBQQ__DiscountTier__c |
| `006`  | Opportunity |
| `001`  | Account |

> Prefix matching is case-insensitive.

## Resolution strategies (in order)

1. **External ID lookup** — query `SELECT Id FROM <Object> WHERE SBQQ__ExternalId__c = '<sourceId>' LIMIT 1` on target
2. **Name+type lookup** — query by `Name` if external ID is blank
3. **Fuzzy match** — if name differs slightly (sandbox suffix stripping), flag with `confidence: "low"` and require manual review
4. **No match** — set `targetId: null`, flag as `MANUAL_REVIEW_REQUIRED`

## Output shape per finding

```json
{
  "path": "SBQQ__PricebookEntryId__c",
  "value": "01t5e000003zXjmAAE",
  "length": 18,
  "keyPrefix": "01t",
  "inferredType": "PricebookEntry",
  "confidence": "high",
  "targetId": null,
  "remapped": false
}
```

## Deeper reference

- [Detection strategies](reference/detection-strategies.md) — 15 vs 18 char disambiguation, false-positive suppression, fields to skip
