# Skill: data-compare

**What:** Field-level comparison of Salesforce records queried from two orgs. Handles skipping of system fields, formula fields, and deep-diffing of CPQ JSON fields.

**When to use:** When the `data-differ` agent needs to compare SOQL query results from source and target orgs.

---

## Field categories

### Always skip (system-managed)
```
Id, CreatedById, CreatedDate, LastModifiedById, LastModifiedDate,
SystemModstamp, IsDeleted, LastActivityDate, LastViewedDate, LastReferencedDate
```

### Always skip (CPQ formula/rollup — read-only, will drift by design)
```
SBQQ__ProductName__c, SBQQ__ProductCode__c, SBQQ__ProductFamily__c,
SBQQ__NetPrice__c, SBQQ__RegularPrice__c  (on Quote Line — calculated)
```

### Deep-diff as JSON
Fields that store JSON blobs (e.g., CPQ configuration attributes, custom metadata JSON):
- Detect: `typeof value === 'string' && value.startsWith('{')`
- Parse both sides, then compare with `JSON.stringify` after key-sorting

### Null delta
A change from `null` → `someValue` (or vice versa) is flagged with `isNullDelta: true` in the change entry — useful for distinguishing "never set" from "wrong value".

## Record matching

Match records across orgs using a **match field** (external ID preferred):
- `SBQQ__ExternalId__c` for CPQ objects (preferred)
- `ProductCode` for Product2
- `Name` as fallback (warn if non-unique)

## Diff output shape

```json
{
  "added":    [{ "record": {...}, "matchField": "SBQQ__ExternalId__c", "key": "PRICE-RULE-001" }],
  "removed":  [{ "record": {...}, "matchField": "...", "key": "..." }],
  "modified": [
    {
      "key": "PRICE-RULE-001",
      "changes": [
        { "field": "SBQQ__Discount__c", "source": 10, "target": 15, "isNullDelta": false }
      ]
    }
  ],
  "identical": ["KEY1", "KEY2"]
}
```

## Deeper reference

- [Field handling details](reference/field-handling.md) — picklist normalization, currency fields, CPQ JSON examples
