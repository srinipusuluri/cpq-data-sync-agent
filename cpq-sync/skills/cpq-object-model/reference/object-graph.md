# CPQ Object Dependency Graph — Full Reference

## Relationship diagram

```
Product2
  ├── SBQQ__ProductOptionGroup__c  (SBQQ__ConfiguredSKU__c → Product2.Id)
  │     └── SBQQ__ProductOption__c (SBQQ__OptionGroup__c → ProductOptionGroup.Id)
  │           └── SBQQ__ProductOption__c.SBQQ__OptionalSKU__c → Product2.Id
  ├── SBQQ__PriceRule__c           (SBQQ__Product__c → Product2.Id, optional)
  │     ├── SBQQ__PriceCondition__c (SBQQ__Rule__c → PriceRule.Id)
  │     └── SBQQ__PriceAction__c   (SBQQ__Rule__c → PriceRule.Id)
  │           └── ⚠ SBQQ__PricebookEntryId__c — often hardcoded 18-char ID
  └── PricebookEntry               (standard SF, links Product2 to Pricebook2)

SBQQ__DiscountSchedule__c
  └── SBQQ__DiscountTier__c        (SBQQ__Schedule__c → DiscountSchedule.Id)
```

## Critical lookup fields by object

### SBQQ__PriceAction__c
| Field | Type | Notes |
|-------|------|-------|
| `SBQQ__Rule__c` | Lookup(PriceRule) | Parent rule — must exist in target |
| `SBQQ__PricebookEntryId__c` | Text(18) | ⚠ Hardcoded ID — remap required |
| `SBQQ__ValueFormula__c` | TextArea | May embed SF IDs in formula text |
| `SBQQ__TargetField__c` | Text | Field API name — stable across orgs |

### SBQQ__PriceCondition__c
| Field | Type | Notes |
|-------|------|-------|
| `SBQQ__Rule__c` | Lookup(PriceRule) | Parent rule |
| `SBQQ__SourceLookupField__c` | Text | Field API name — stable |
| `SBQQ__FilterValue__c` | Text | May contain hardcoded IDs if filtering by Id |

### SBQQ__ProductOption__c
| Field | Type | Notes |
|-------|------|-------|
| `SBQQ__ConfiguredSKU__c` | Lookup(Product2) | Bundle product |
| `SBQQ__OptionalSKU__c` | Lookup(Product2) | Component product |
| `SBQQ__OptionGroup__c` | Lookup(ProductOptionGroup) | Remap required |

## Known CPQ quirks

- **EvaluationOrder uniqueness**: `SBQQ__EvaluationOrder__c` on `SBQQ__PriceRule__c` must be unique per `SBQQ__Scope__c` value within the same org. When inserting into target, query existing max order and increment.
- **Active flag**: `SBQQ__Active__c` should be `false` during migration, then activated after validation to avoid firing mid-migration.
- **Recursion protection**: CPQ has recursion protection flags. If syncing triggers CPQ re-calculation, set `SBQQ__Calculating__c` checks in pre-flight.
