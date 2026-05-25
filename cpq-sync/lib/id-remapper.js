'use strict';

// Key prefixes for Salesforce object types relevant to CPQ sync.
// Matching is case-insensitive on the first 3 chars of an ID.
const CPQ_KEY_PREFIXES = {
  '01s': 'Product2',
  '01t': 'PricebookEntry',
  '0qh': 'SBQQ__PriceRule__c',
  '0qi': 'SBQQ__PriceAction__c',
  'a0q': 'SBQQ__ProductOption__c',
  'a0r': 'SBQQ__DiscountSchedule__c',
  'a0s': 'SBQQ__ProductOptionGroup__c',
  'a0t': 'SBQQ__DiscountTier__c',
  '006': 'Opportunity',
  '001': 'Account',
};

const SF_ID_RE = /\b([A-Za-z0-9]{15}(?:[A-Za-z0-9]{3})?)\b/g;

function inferType(id) {
  const prefix = id.slice(0, 3).toLowerCase();
  return CPQ_KEY_PREFIXES[prefix] || null;
}

function isSfId(str) {
  if (str.length !== 15 && str.length !== 18) return false;
  if (!/^[A-Za-z0-9]+$/.test(str)) return false;
  return inferType(str) !== null;
}

/**
 * Recursively walk `obj` and return every string value that looks like a
 * Salesforce ID with a known CPQ key prefix.
 *
 * @param {*}      obj   Any JSON-serialisable value
 * @param {string} path  Dot-notation path accumulator (start with '')
 * @returns {Array<{path,value,length,keyPrefix,inferredType,confidence}>}
 */
function detectHardcodedIds(obj, path = '') {
  const findings = [];

  if (typeof obj === 'string') {
    // Reset lastIndex each iteration because we reuse the regex
    SF_ID_RE.lastIndex = 0;
    const seen = new Set();
    let m;
    while ((m = SF_ID_RE.exec(obj)) !== null) {
      const candidate = m[1];
      if (seen.has(candidate)) continue;
      seen.add(candidate);

      if (!isSfId(candidate)) continue;

      const len = candidate.length;
      const keyPrefix = candidate.slice(0, 3);
      const inferredType = inferType(candidate);

      findings.push({
        path,
        value: candidate,
        length: len,
        keyPrefix,
        inferredType,
        confidence: len === 18 ? 'high' : 'medium',
      });
    }
  } else if (Array.isArray(obj)) {
    obj.forEach((item, i) => {
      findings.push(...detectHardcodedIds(item, path ? `${path}[${i}]` : `[${i}]`));
    });
  } else if (obj !== null && typeof obj === 'object') {
    for (const [key, val] of Object.entries(obj)) {
      findings.push(...detectHardcodedIds(val, path ? `${path}.${key}` : key));
    }
  }

  return findings;
}

/**
 * Apply a sourceToTarget map to a list of findings.
 * Returns findings annotated with targetId and remapped flag.
 */
function remapIds(findings, sourceToTargetMap = {}) {
  return findings.map(f => {
    const targetId = sourceToTargetMap[f.value] ?? null;
    return { ...f, targetId, remapped: targetId !== null };
  });
}

module.exports = { detectHardcodedIds, remapIds, isSfId, inferType, CPQ_KEY_PREFIXES };
