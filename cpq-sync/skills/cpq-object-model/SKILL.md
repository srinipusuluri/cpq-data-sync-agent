# Skill: cpq-object-model

**What:** Knowledge of the Salesforce CPQ object dependency graph — which objects own which, the correct insertion order, external ID conventions, and known pitfalls per object type.

**When to use:** Before diffing, syncing, or validating any CPQ object. Always consult this skill first to determine insertion order and the right external ID field for match-on-upsert.

---

## Quick reference — insertion order

Sync objects in this order to satisfy foreign-key constraints:

```
1. Product2                         (no CPQ dependencies)
2. SBQQ__DiscountSchedule__c        (no CPQ dependencies)
3. SBQQ__DiscountTier__c            → SBQQ__Schedule__c (DiscountSchedule)
4. SBQQ__ProductOptionGroup__c      → SBQQ__ConfiguredSKU__c (Product2)
5. SBQQ__ProductOption__c           → SBQQ__ConfiguredSKU__c, SBQQ__OptionalSKU__c, SBQQ__OptionGroup__c
6. SBQQ__PriceRule__c               (no CPQ dependencies — but may ref Product2)
7. SBQQ__PriceCondition__c          → SBQQ__Rule__c (PriceRule)
8. SBQQ__PriceAction__c             → SBQQ__Rule__c (PriceRule)
9. SBQQ__PricebookEntry linkage     (use standard Pricebook2 APIs)
```

## External ID conventions

| Object | Recommended external ID field |
|--------|-------------------------------|
| Product2 | `ProductCode` |
| SBQQ__ProductOption__c | `SBQQ__ExternalId__c` |
| SBQQ__ProductOptionGroup__c | `SBQQ__ExternalId__c` |
| SBQQ__PriceRule__c | `SBQQ__ExternalId__c` |
| SBQQ__PriceAction__c | `SBQQ__ExternalId__c` |
| SBQQ__PriceCondition__c | `SBQQ__ExternalId__c` |
| SBQQ__DiscountSchedule__c | `SBQQ__ExternalId__c` |
| SBQQ__DiscountTier__c | `SBQQ__ExternalId__c` |

> If `SBQQ__ExternalId__c` is blank, fall back to `Name` — but warn, since Name is not guaranteed unique.

## Known pitfalls

- **SBQQ__PriceAction__c formula fields** often contain hardcoded 18-char PricebookEntry IDs — always run `id-remap` skill before syncing.
- **SBQQ__EvaluationOrder__c** on PriceRule must be unique per scope; re-order before inserting into target.
- **SBQQ__OptionGroup__c** lookup on ProductOption must point to the target org's group ID, not the source ID.
- Deleting a `SBQQ__DiscountSchedule__c` that is referenced by a product will cascade-fail; check references first.

## Deeper reference

- [Object dependency graph](reference/object-graph.md) — full relationship diagram with field names
