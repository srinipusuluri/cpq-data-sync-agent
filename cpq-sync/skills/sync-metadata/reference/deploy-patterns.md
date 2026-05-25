# Metadata Deploy Patterns — Full Reference

## Rollback strategy

Salesforce metadata deploys are **not transactional** — a partially-deployed package cannot be automatically rolled back. To mitigate:

1. **Before deploy**: retrieve current state of all target components into `~/.cpq-sync/backups/<timestamp>/`
2. **On failure**: redeploy the backup package to restore the pre-deploy state
3. Always deploy to a **scratch org** or **dev sandbox** first, never directly to UAT/Prod

```bash
# Backup before deploy
sf project retrieve start \
  --manifest manifest/package.xml \
  --target-org <target-alias> \
  --output-dir ~/.cpq-sync/backups/$(date +%Y%m%d_%H%M%S)
```

## Test level selection

| Environment | Recommended test level |
|-------------|----------------------|
| Scratch org | `NoTestRun` |
| Dev sandbox | `RunLocalTests` |
| UAT sandbox | `RunLocalTests` |
| Production | `RunAllTestsInOrg` |

Never use `NoTestRun` outside scratch orgs.

## Profile and PermissionSet handling

**Never sync Profiles or PermissionSets automatically** — they are org-specific and contain user assignments that differ between orgs. If a component being deployed has profile visibility settings, strip those from the XML before deploying:

Remove from CustomObject XML:
```xml
<!-- Strip these entire blocks -->
<listViews>...</listViews>
<searchLayouts>...</searchLayouts>
```

## Destructive changes

Generate `destructiveChangesPost.xml` for removed components. Never include `destructiveChangesPre.xml` unless you are sure the component has no dependencies. Always deploy destructive changes in a separate step after validating the non-destructive deploy succeeds.

## Deploy result interpretation

Success codes in the deploy result:
- `Succeeded` — all components deployed, all tests passed
- `SucceededPartial` — some components deployed, some errors (treat as failure for sync purposes)
- `Failed` — deploy failed entirely, target org unchanged

On any non-`Succeeded` status, write the full `details.componentFailures` array to the audit log.
