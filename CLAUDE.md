# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Salesforce DX project (`sfdcdev5`) using source API version **66.0**. The default target org alias is `sfdc4`. All metadata lives under `force-app/` (the default package directory).

## Common Commands

### Salesforce CLI

```bash
# Deploy local source to the default org
sf project deploy start --source-dir force-app

# Retrieve metadata from the default org
sf project retrieve start --source-dir force-app

# Deploy using the manifest
sf project deploy start --manifest manifest/package.xml

# Create a scratch org (Developer edition)
sf org create scratch --definition-file config/project-scratch-def.json --alias <alias> --set-default

# Run all Apex tests
sf apex run test --test-level RunLocalTests --output-dir .apex-tests --result-format human

# Run a single Apex test class
sf apex run test --class-names MyTestClass --result-format human

# Run an anonymous Apex script
sf apex run --file scripts/apex/hello.apex

# Run a SOQL query
sf data query --query "$(cat scripts/soql/account.soql)" --use-tooling-api

# Open the default org in a browser
sf org open
```

### JavaScript / LWC

```bash
# Lint Aura and LWC JavaScript
npm run lint

# Run LWC Jest unit tests
npm run test:unit

# Run a single LWC test file
npx sfdx-lwc-jest -- --testPathPattern path/to/component/__tests__/myComponent.test.js

# Run tests in watch mode
npm run test:unit:watch

# Run tests with coverage report
npm run test:unit:coverage

# Format all supported files (Apex, HTML, JS, XML, etc.)
npm run prettier

# Verify formatting without writing
npm run prettier:verify
```

## Architecture

### Metadata layout

All Salesforce metadata is organized under `force-app/main/default/` following standard SFDX source format:

| Path | Content |
|------|---------|
| `force-app/main/default/classes/` | Apex classes (`.cls` + `-meta.xml`) |
| `force-app/main/default/triggers/` | Apex triggers |
| `force-app/main/default/lwc/` | Lightning Web Components |
| `force-app/main/default/aura/` | Aura components |
| `force-app/main/default/pages/` | Visualforce pages |
| `force-app/main/default/staticresources/` | Static resources |

### LWC component structure

Each LWC component lives in its own folder under `lwc/` with: `.html`, `.js`, `.js-meta.xml`, optional `.css`, and a `__tests__/` subfolder for Jest tests.

### Linting rules

- **LWC JS**: `@salesforce/eslint-config-lwc/recommended` — enforces LWC-specific constraints (no `document`/`window` direct access, wire adapter rules).
- **Aura JS**: `@salesforce/eslint-plugin-aura` recommended + locker rules.
- **LWC test files**: same LWC config with `@lwc/lwc/no-unexpected-wire-adapter-usages` disabled.

### Pre-commit hook

Husky runs `lint-staged` on every commit, which:
1. Runs **Prettier** on all changed source files.
2. Runs **ESLint** on changed Aura/LWC JS files.
3. Runs **Jest** (bail on first failure, only tests related to changed LWC files).

Fix formatting or lint issues before committing; the hook will block the commit otherwise.

### Manifest

`manifest/package.xml` covers all wildcard retrieval/deployment for: `ApexClass`, `ApexComponent`, `ApexPage`, `ApexTestSuite`, `ApexTrigger`, `AuraDefinitionBundle`, `LightningComponentBundle`, `StaticResource`.

### Scratch org definition

`config/project-scratch-def.json` defines a Developer-edition scratch org with Lightning Experience enabled. Use it when creating ephemeral orgs for feature development.
