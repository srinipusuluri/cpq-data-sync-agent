# Metadata XML Normalization — Full Reference

## Sorting algorithm for repeating elements

Some metadata types have repeating child elements that may appear in different order across orgs. Sort these before comparing:

- `<fields>` blocks inside CustomObject — sort by `<fullName>` text content
- `<listViews>` — sort by `<fullName>`
- `<recordTypes>` — sort by `<fullName>`
- `<sharingRules>` — sort by first child text node
- `<profileActionOverrides>` — sort by `<actionName>`

```js
function sortRepeatingElements(xmlObj, tag) {
  if (xmlObj[tag] && Array.isArray(xmlObj[tag])) {
    xmlObj[tag].sort((a, b) => {
      const aKey = a.fullName?.[0] || a.name?.[0] || JSON.stringify(a);
      const bKey = b.fullName?.[0] || b.name?.[0] || JSON.stringify(b);
      return aKey.localeCompare(bKey);
    });
  }
}
```

## Volatile fields — complete list

Strip these from the parsed XML tree before serializing for comparison:

```
createdById, createdDate, lastModifiedById, lastModifiedDate,
systemModstamp, lastViewedDate, lastReferencedDate,
id (inner text element only — preserve fullName attribute)
```

## Aura / LWC bundles

For `AuraDefinitionBundle` and `LightningComponentBundle`:
- Compare each file in the bundle separately (`.js`, `.html`, `.css`, `-meta.xml`)
- The bundle's `-meta.xml` has volatile attributes — apply same stripping rules
- JS and HTML files are compared as plain text (no XML normalization needed)

## False positive suppression

These differences are **expected** and should be downgraded from "modified" to "informational":
- `<apiVersion>` differences of ±1 version (sandbox may lag by one release)
- `<description>` field — often manually updated; flag but don't block sync
- Profile/PermSet `<userPermissions>` — org-specific; never sync these automatically

## xml2js parse options for normalization

```js
const { parseStringPromise } = require('xml2js');
const opts = {
  explicitArray: true,
  explicitCharkey: false,
  trim: true,
  normalize: true,
  normalizeTags: false,   // preserve camelCase
  mergeAttrs: false
};
const parsed = await parseStringPromise(xmlStr, opts);
```
