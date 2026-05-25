# Skill: metadata-compare

**What:** How to diff Salesforce metadata XML between two orgs — normalize volatile attributes, compare element content, and produce a structured added/removed/modified report per component.

**When to use:** When comparing metadata retrieved from source and target orgs via the Metadata API or SF CLI retrieve. Called by the `metadata-differ` agent.

---

## Normalization rules (must apply before comparing)

Strip these elements entirely — they differ across orgs and carry no semantic value:

```
createdById, createdDate, lastModifiedById, lastModifiedDate,
systemModstamp, id (inner element, not component fullName)
```

Additional steps:
1. Normalize line endings to `\n`
2. Sort repeating child elements alphabetically by their first text node (e.g., `<fields>` blocks inside custom objects)
3. Strip trailing whitespace per line

## Diff output shape

```json
{
  "componentName": "PricebookEntry.LaptopPro_Standard",
  "status": "modified",
  "changes": [
    { "line": 4, "source": "<unitPrice>2499.00</unitPrice>", "target": "<unitPrice>2299.00</unitPrice>" }
  ]
}
```

`status` is one of: `"identical"`, `"modified"`, `"added"`, `"removed"`.

## Set-level diff

When diffing a whole retrieve:

```json
{
  "added":    [{ "componentName": "...", "status": "added" }],
  "removed":  [{ "componentName": "...", "status": "removed" }],
  "modified": [{ "componentName": "...", "status": "modified", "changes": [...] }],
  "identical": ["ComponentName1", "ComponentName2"]
}
```

## Deeper reference

- [Normalization details](reference/normalize.md) — XML sorting algorithm, edge cases for Aura/LWC bundles
