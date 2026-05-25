# Skill: sync-metadata

**What:** Deploy Salesforce metadata from source to target using SF CLI / Metadata API, with check-only (dry-run) support and destructive changes handling.

**When to use:** When the `sync-orchestrator` agent needs to deploy metadata changes identified by the `metadata-differ` agent.

---

## Standard deploy

```bash
sf project deploy start \
  --manifest manifest/package.xml \
  --target-org <target-alias> \
  --test-level RunLocalTests \
  --wait 30
```

## Dry-run (check-only)

```bash
sf project deploy start \
  --manifest manifest/package.xml \
  --target-org <target-alias> \
  --dry-run \
  --test-level RunLocalTests \
  --wait 30
```

`--dry-run` maps to `--check-only` in older CLI versions. Always prefer `--dry-run` in the `--dry-run` flag flow. Check-only validates compilation and test results without committing.

## Selective deploy (modified components only)

Build a temporary package.xml from the metadata-differ output containing only `modified` and `added` components:

```xml
<Package xmlns="http://soap.sforce.com/2006/04/metadata">
  <types>
    <members>LaptopPro_Standard</members>
    <name>PricebookEntry</name>
  </types>
  <version>66.0</version>
</Package>
```

## Destructive changes

For `removed` components: create `destructiveChangesPost.xml` alongside `package.xml`. Never deploy destructive changes without explicit `--destructive` flag from the user.

## Deploy result shape

```json
{
  "status": "Succeeded",
  "numberComponentsDeployed": 3,
  "numberComponentErrors": 0,
  "numberTestsCompleted": 12,
  "numberTestErrors": 0,
  "details": { "componentSuccesses": [...], "runTestResult": {...} }
}
```

## Deeper reference

- [Deploy patterns](reference/deploy-patterns.md) — rollback strategy, test level selection, profile/permission set handling
