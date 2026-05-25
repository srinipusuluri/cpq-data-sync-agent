'use strict';

// Element names stripped before comparison — volatile across orgs.
const VOLATILE_ELEMENTS = new Set([
  'createdbyid', 'createddate', 'lastmodifiedbyid', 'lastmodifieddate',
  'systemmodstamp', 'lastvieweddate', 'lastreferenceddate',
]);

/**
 * Remove volatile XML elements (case-insensitive tag matching) and
 * normalize whitespace so two files that differ only in metadata noise
 * compare as equal.
 */
function normalizeXml(xmlStr) {
  let s = xmlStr;

  // Strip volatile element pairs (self-closing not needed for SF metadata)
  for (const tag of VOLATILE_ELEMENTS) {
    // Build a regex that matches <Tag>...</Tag> case-insensitively
    const re = new RegExp(`\\s*<${tag}>[^<]*</${tag}>`, 'gi');
    s = s.replace(re, '');
  }

  // Normalize CRLF → LF, collapse trailing spaces per line
  s = s.replace(/\r\n/g, '\n')
       .replace(/[^\S\n]+\n/g, '\n')  // trailing spaces before newline
       .trim();

  return s;
}

/**
 * Diff two XML strings for a single named component.
 * Returns { componentName, status, changes }.
 * status is 'identical' | 'modified'.
 */
function diffMetadata(sourceXml, targetXml, componentName) {
  const normSource = normalizeXml(sourceXml);
  const normTarget = normalizeXml(targetXml);

  if (normSource === normTarget) {
    return { componentName, status: 'identical', changes: [] };
  }

  const srcLines = normSource.split('\n');
  const tgtLines = normTarget.split('\n');
  const changes = [];

  const len = Math.max(srcLines.length, tgtLines.length);
  for (let i = 0; i < len; i++) {
    const sl = (srcLines[i] ?? '').trim();
    const tl = (tgtLines[i] ?? '').trim();
    if (sl !== tl) {
      changes.push({ line: i + 1, source: sl, target: tl });
    }
  }

  return { componentName, status: 'modified', changes };
}

/**
 * Diff two maps of { componentName → xmlString }.
 * Returns { added, removed, modified, identical }.
 */
function diffMetadataSets(sourceMap, targetMap) {
  const result = { added: [], removed: [], modified: [], identical: [] };

  for (const [name, srcXml] of Object.entries(sourceMap)) {
    if (!(name in targetMap)) {
      result.added.push({ componentName: name, status: 'added' });
    } else {
      const d = diffMetadata(srcXml, targetMap[name], name);
      if (d.status === 'modified') {
        result.modified.push(d);
      } else {
        result.identical.push(name);
      }
    }
  }

  for (const name of Object.keys(targetMap)) {
    if (!(name in sourceMap)) {
      result.removed.push({ componentName: name, status: 'removed' });
    }
  }

  return result;
}

module.exports = { normalizeXml, diffMetadata, diffMetadataSets };
