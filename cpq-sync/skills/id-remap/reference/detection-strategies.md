# ID Detection Strategies — Full Reference

## 15 vs 18 character disambiguation

An 18-char ID's last 3 characters are a case-insensitive checksum of the first 15. To convert 15→18 or verify an 18-char ID:

```js
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ012345';

function verify18CharId(id18) {
  if (id18.length !== 18) return false;
  const id15 = id18.slice(0, 15);
  let checksum = '';
  for (let i = 0; i < 3; i++) {
    let sum = 0;
    for (let j = 0; j < 5; j++) {
      const c = id15[i * 5 + j];
      if (c >= 'A' && c <= 'Z') sum += 1 << j;
    }
    checksum += CHARS[sum];
  }
  return checksum === id18.slice(15).toUpperCase();
}
```

Use this to promote medium-confidence 15-char detections to high when the surrounding text also has a matching 18-char form.

## False positive suppression

These patterns look like SF IDs but are not — skip them:
- Hex color codes: `#A1B2C3` (6 chars, prefixed with `#`)
- UUID segments: `550e8400-e29b` (contain hyphens)
- MD5/SHA hashes: 32/40 hex chars — longer than 18
- ProductCode values that happen to be 15 chars — only flag if key prefix matches

Fields that should be skipped for ID scanning (these legitimately contain long alphanumeric strings):
```
ProductCode, SBQQ__ExternalId__c, EAN, SKU, Serial__c,
SBQQ__ValueFormula__c (scan this separately — IDs may be embedded)
```

For `SBQQ__ValueFormula__c`: scan for IDs but don't skip; report as `confidence: "embedded-in-formula"`.

## Scan depth

Scan recursively through:
- All string fields on the record
- JSON-parsed string fields (one level of JSON parse)
- XML attribute values in metadata (scan after normalization)

Do NOT scan:
- Field labels / descriptions
- Error message strings
- Audit log entries

## Resolution fallback tree

```
1. SBQQ__ExternalId__c exact match on target
   ↓ (not found)
2. ProductCode match (for Product2 IDs)
   ↓ (not found)
3. Name match (case-insensitive, after sandbox suffix strip)
   ↓ (not found or ambiguous)
4. Manual review — set targetId: null, flag MANUAL_REVIEW_REQUIRED
```

Confidence mapping:
| Resolution method | Confidence |
|-------------------|------------|
| External ID exact | `high` |
| ProductCode exact | `high` |
| Name exact | `medium` |
| Name after suffix strip | `low` |
| No match | `none` |
