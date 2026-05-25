# ID Validation Rules — Full Reference

## 18-char checksum verification

The last 3 characters of an 18-char Salesforce ID are a base-32 checksum over the first 15. See `id-remap/reference/detection-strategies.md` for the algorithm. Checksum failure means the ID was truncated or corrupted — treat as `INVALID_FORMAT`.

## Polymorphic fields

Some fields accept multiple object types (e.g., `WhatId` on Task accepts Opportunity, Case, etc.). For CPQ:

- `SBQQ__Object__c` (on PriceCondition) — can reference any object API name, not an ID
- `SBQQ__TargetField__c` (on PriceAction) — field API name string, not an ID

Do not run ID validation against these fields.

## CPQ-specific validation rules

### Price rule evaluation order
After syncing PriceRules, validate:
```sql
SELECT SBQQ__EvaluationOrder__c, COUNT(Id) cnt
FROM SBQQ__PriceRule__c
WHERE SBQQ__Scope__c = 'Quote' AND SBQQ__Active__c = true
GROUP BY SBQQ__EvaluationOrder__c
HAVING COUNT(Id) > 1
```
Any result with `cnt > 1` is a CPQ configuration error — evaluation order must be unique.

### Product option group consistency
Every `SBQQ__ProductOption__c` linked to a group must have the same `SBQQ__ConfiguredSKU__c` as the group's `SBQQ__ConfiguredSKU__c`. Validate post-sync:
```sql
SELECT Id, SBQQ__OptionGroup__r.SBQQ__ConfiguredSKU__c, SBQQ__ConfiguredSKU__c
FROM SBQQ__ProductOption__c
WHERE SBQQ__OptionGroup__c != null
```
Flag any row where the two configured SKUs differ.

### PricebookEntry ID type-check

For any value in `SBQQ__PricebookEntryId__c`, the key prefix must be `01t`. If the detected prefix is `01s` (Product2), it likely means the developer confused Product2.Id with PricebookEntry.Id — a common mistake.

## Validation report shape (full)

```json
{
  "preFlightChecks": [
    { "check": "EvaluationOrderUniqueness", "status": "PASS" },
    { "check": "OptionGroupConsistency",    "status": "PASS" },
    { "check": "HardcodedIdScan",           "status": "FAIL",
      "findings": [
        { "object": "SBQQ__PriceAction__c", "field": "SBQQ__PricebookEntryId__c",
          "id": "01t5e000003zXjmAAE", "action": "MANUAL_REVIEW_REQUIRED" }
      ]
    }
  ],
  "postFlightChecks": [
    { "check": "RecordCountMatch",    "status": "PASS" },
    { "check": "FKIntegrity",         "status": "PASS" }
  ]
}
```
