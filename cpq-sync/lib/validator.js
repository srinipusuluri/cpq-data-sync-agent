'use strict';

const { detectHardcodedIds, CPQ_KEY_PREFIXES } = require('./id-remapper');

/**
 * Validate the structural format of a Salesforce ID.
 * Returns { valid, keyPrefix?, inferredType?, reason? }
 */
function validateIdFormat(id) {
  if (typeof id !== 'string') {
    return { valid: false, reason: `Expected string, got ${typeof id}` };
  }
  if (id.length !== 15 && id.length !== 18) {
    return { valid: false, reason: `Invalid length: ${id.length} (expected 15 or 18)` };
  }
  if (!/^[A-Za-z0-9]+$/.test(id)) {
    return { valid: false, reason: 'Contains non-alphanumeric characters' };
  }

  const keyPrefix = id.slice(0, 3);
  const lowerPrefix = keyPrefix.toLowerCase();
  const inferredType = CPQ_KEY_PREFIXES[lowerPrefix] || null;

  return {
    valid: true,
    keyPrefix,
    inferredType: inferredType || 'Unknown',
  };
}

/**
 * Validate a set of records for required fields and hardcoded IDs.
 * `schema.required` is an array of field names that must be non-null/non-empty.
 *
 * Returns an array of issue objects.
 */
function validateRecordSet(records, schema = {}) {
  const issues = [];
  const requiredFields = schema.required || [];

  for (const record of records) {
    const label = record.Name || record.Id || '(unknown)';

    // Required field check
    for (const field of requiredFields) {
      const v = record[field];
      if (v === null || v === undefined || v === '') {
        issues.push({
          severity: 'CRITICAL',
          type: 'missing-required',
          record: label,
          field,
        });
      }
    }

    // Hardcoded ID scan — flag IDs found outside of standard lookup fields
    const findings = detectHardcodedIds(record);
    for (const f of findings) {
      // Skip the record's own Id field and standard FK fields ending in 'Id' or '__c'
      // that are expected to hold IDs (they'll be remapped separately)
      const lastSegment = f.path.split('.').pop();
      const isStandardFk = lastSegment === 'Id' ||
                           lastSegment.endsWith('__c') ||
                           lastSegment.endsWith('Id');

      // We still want to flag SBQQ__PricebookEntryId__c — it's a text field, not a real lookup
      const isTextStoredId = lastSegment === 'SBQQ__PricebookEntryId__c';

      if (!isStandardFk || isTextStoredId) {
        issues.push({
          severity: 'CRITICAL',
          type: 'hardcoded-id',
          record: label,
          field: f.path,
          id: f.value,
          inferredType: f.inferredType,
          confidence: f.confidence,
        });
      }
    }
  }

  return issues;
}

module.exports = { validateIdFormat, validateRecordSet };
