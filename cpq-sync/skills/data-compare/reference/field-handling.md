# Data Comparison — Field Handling Reference

## Currency fields

Currency fields are stored as numbers in the API. Compare them numerically, not as strings. A difference of `< 0.001` may be floating-point noise — treat as identical.

```js
function currencyEqual(a, b) {
  if (a === null && b === null) return true;
  if (a === null || b === null) return false;
  return Math.abs(Number(a) - Number(b)) < 0.001;
}
```

## Picklist values

Picklist values are strings — compare case-sensitively. If a picklist value exists in source but not in target's field metadata, flag it as `PICKLIST_VALUE_MISSING` and block the upsert for that record.

## CPQ JSON fields

CPQ stores configuration attributes and pricing details as JSON strings in `LongTextArea` fields. Parse both sides and do a deep structural diff:

```js
function diffJsonField(sourceStr, targetStr, fieldName) {
  try {
    const src = JSON.parse(sourceStr || '{}');
    const tgt = JSON.parse(targetStr || '{}');
    // Normalize key order, then compare
    return JSON.stringify(src, Object.keys(src).sort()) ===
           JSON.stringify(tgt, Object.keys(tgt).sort());
  } catch {
    // Fall back to string comparison if not valid JSON
    return sourceStr === targetStr;
  }
}
```

Key CPQ JSON fields to deep-diff:
- `SBQQ__ConfigurationAttributes__c` (on Quote)
- `SBQQ__AdditionalDiscountAmount__c` — note: stored as number, not JSON

## Null vs blank

Treat `null` and `""` (empty string) as **different** values. A field being explicitly set to `""` vs. never set is a meaningful distinction in CPQ (especially for formula trigger fields).

## Record matching edge cases

When matching by `Name`:
- Strip trailing sandbox suffixes (e.g., `My Product (UAT)` → `My Product`) only if the user has enabled sandbox suffix stripping in config
- After stripping, if multiple records match, log `AMBIGUOUS_MATCH` and skip (do not guess)

## Formula field detection

CPQ formula fields can only be detected at runtime by querying the object's field metadata. Cache the field describe result:

```bash
sf sobject describe --sobject SBQQ__PriceAction__c --target-org <alias> --json \
  | jq '.result.fields[] | select(.calculated==true) | .name'
```

Add detected formula fields to the skip set dynamically.
