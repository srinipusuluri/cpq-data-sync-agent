---
name: compare-metadata
description: Retrieves metadata from source and target orgs, normalizes XML (strips volatile fields), and prints a structured diff report of added/removed/modified components.
command: /cpq-sync:compare-metadata
args:
  - name: --source
    type: string
    required: true
    description: Source org alias (e.g. DEV).
  - name: --target
    type: string
    required: true
    description: Target org alias (e.g. UAT).
  - name: --types
    type: string
    required: false
    description: Comma-separated list of metadata types to compare (e.g. PricebookEntry,CustomObject). Defaults to all types in manifest/package.xml.
  - name: --output
    type: string
    required: false
    description: Path to write the JSON diff report. Defaults to ~/.cpq-sync/reports/metadata-diff-<ts>.json.
agent: metadata-differ
---

# /cpq-sync:compare-metadata

**Purpose:** Non-destructive metadata comparison. Shows what would change if you deployed source metadata to target.

## What it does

1. Authenticates to both orgs via `org-connector` agent
2. Retrieves metadata for the specified types from both orgs into temp directories
3. Normalizes XML (strips `createdById`, `lastModifiedDate`, etc.; sorts repeating elements)
4. Diffs normalized XML file by file
5. Prints a summary table and full diff to the console
6. Writes the JSON report to the output path

## Output format

Console:
```
=== Metadata Comparison: DEV → UAT ===
Types compared: PricebookEntry

MODIFIED (1)
  PricebookEntry.LaptopPro_Standard
    line 4: <unitPrice>2499.00</unitPrice>
         →  <unitPrice>2299.00</unitPrice>

ADDED    (0)
REMOVED  (0)
IDENTICAL (42)
```

## Example usage

```bash
/cpq-sync:compare-metadata --source DEV --target UAT
/cpq-sync:compare-metadata --source DEV --target UAT --types PricebookEntry,CustomObject
/cpq-sync:compare-metadata --source DEV --target UAT --output /tmp/my-diff.json
```

## Notes

- Read-only — no changes are made to any org
- Temp retrieve directories are cleaned up automatically
- Large retrieves (> 100 components) may take several minutes
