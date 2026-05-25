'use strict';

// System-managed fields — always skip in comparison.
const SYSTEM_FIELDS = new Set([
  'Id', 'CreatedById', 'CreatedDate', 'LastModifiedById', 'LastModifiedDate',
  'SystemModstamp', 'IsDeleted', 'LastActivityDate', 'LastViewedDate',
  'LastReferencedDate',
]);

// CPQ formula / rollup fields — calculated, will differ by design.
const FORMULA_FIELDS = new Set([
  'SBQQ__ProductName__c', 'SBQQ__ProductCode__c', 'SBQQ__ProductFamily__c',
  'SBQQ__NetPrice__c', 'SBQQ__RegularPrice__c',
]);

function shouldSkipField(name) {
  return SYSTEM_FIELDS.has(name) || FORMULA_FIELDS.has(name);
}

function parseIfJson(val) {
  if (typeof val !== 'string' || !val.startsWith('{')) return val;
  try { return JSON.parse(val); } catch { return val; }
}

function stableStringify(v) {
  if (v === null || v === undefined) return String(v);
  if (typeof v !== 'object') return JSON.stringify(v);
  // Sort keys for stable comparison
  const keys = Object.keys(v).sort();
  const obj = {};
  for (const k of keys) obj[k] = v[k];
  return JSON.stringify(obj);
}

function valuesEqual(a, b) {
  const pa = parseIfJson(a);
  const pb = parseIfJson(b);
  return stableStringify(pa) === stableStringify(pb);
}

/**
 * Compare two individual records field-by-field.
 * Returns an array of { field, source, target, isNullDelta } change entries.
 */
function diffRecords(sourceRec, targetRec, options = {}) {
  const { skipFields = [] } = options;
  const changes = [];

  const allFields = new Set([
    ...Object.keys(sourceRec),
    ...Object.keys(targetRec),
  ]);

  for (const field of allFields) {
    if (shouldSkipField(field) || skipFields.includes(field)) continue;

    const sv = sourceRec[field] ?? null;
    const tv = targetRec[field] ?? null;

    if (!valuesEqual(sv, tv)) {
      changes.push({
        field,
        source: sv,
        target: tv,
        isNullDelta: sv === null || tv === null,
      });
    }
  }

  return changes;
}

/**
 * Compare two arrays of records, matching by `matchField`.
 * Returns { added, removed, modified, identical }.
 */
function diffRecordSets(sourceRecords, targetRecords, matchField = 'SBQQ__ExternalId__c') {
  const targetMap = new Map(
    targetRecords.map(r => [r[matchField], r])
  );

  const result = { added: [], removed: [], modified: [], identical: [] };

  for (const src of sourceRecords) {
    const key = src[matchField];
    const tgt = targetMap.get(key);

    if (!tgt) {
      result.added.push({ record: src, matchField, key });
    } else {
      const changes = diffRecords(src, tgt);
      if (changes.length > 0) {
        result.modified.push({ key, changes, source: src, target: tgt });
      } else {
        result.identical.push(key);
      }
    }
  }

  for (const tgt of targetRecords) {
    const key = tgt[matchField];
    if (!sourceRecords.some(r => r[matchField] === key)) {
      result.removed.push({ record: tgt, matchField, key });
    }
  }

  return result;
}

module.exports = { diffRecords, diffRecordSets, shouldSkipField };
