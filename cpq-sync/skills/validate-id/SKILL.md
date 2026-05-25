# Skill: validate-id

**What:** Given an ID string, verify its format (length, character set, key prefix), infer its object type, and optionally confirm it exists in a target org.

**When to use:** Post-remap validation to confirm that remapped target IDs are valid and of the right type. Also used in pre-flight checks before any sync operation.

---

## Format validation

An ID is structurally valid if:
1. Length is exactly 15 or 18 characters
2. All characters are alphanumeric (`[A-Za-z0-9]`)
3. First 3 characters match a known key prefix (see `id-remap` skill)

18-char IDs include a 3-char checksum suffix — validate it if precision is needed (see reference).

## Type-check

Once the key prefix is known, assert it matches the field's expected type:

| Field | Expected prefix |
|-------|----------------|
| `SBQQ__PricebookEntryId__c` | `01t` |
| `SBQQ__Rule__c` (on PriceAction) | `0Qh` |
| `SBQQ__Schedule__c` (on DiscountTier) | `a0R` |
| `SBQQ__OptionGroup__c` | `a0S` |

Mismatched prefix → `TYPE_MISMATCH` error, block sync.

## Existence check (live org)

```bash
sf data query \
  --query "SELECT Id FROM <InferredObject> WHERE Id = '<id>' LIMIT 1" \
  --target-org <alias> \
  --json
```

`totalSize === 0` → ID does not exist in target → `MISSING_IN_TARGET`.

## Validity report shape

```json
{
  "id": "01t5e000003zXjmAAE",
  "valid": true,
  "keyPrefix": "01t",
  "inferredType": "PricebookEntry",
  "existsInTarget": false,
  "status": "MISSING_IN_TARGET"
}
```

`status` values: `VALID`, `MISSING_IN_TARGET`, `TYPE_MISMATCH`, `INVALID_FORMAT`.

## Deeper reference

- [Validation rules](reference/validation-rules.md) — 18-char checksum algorithm, edge cases for polymorphic fields
