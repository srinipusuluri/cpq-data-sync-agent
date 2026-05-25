#!/usr/bin/env node
'use strict';

/**
 * CPQ Sync plugin — end-to-end validation assertions.
 * Runs against sample-data/ only. Zero real org connections.
 *
 * Usage:  node tests/assertions.js
 * Exit 0 = all pass, Exit 1 = one or more failures.
 */

const path = require('path');
const PLUGIN_DIR = path.join(__dirname, '..');

const fs = require('fs');
const { detectHardcodedIds }  = require('../lib/id-remapper');
const { diffMetadata }        = require('../lib/metadata-differ');
const { diffRecordSets }      = require('../lib/data-differ');
const { validateIdFormat }    = require('../lib/validator');
const mockSf                  = require('../lib/mock-sf');

// ─── ANSI helpers ─────────────────────────────────────────────────────────────
const G = '\x1b[32m';   // green
const R = '\x1b[31m';   // red
const B = '\x1b[1m';    // bold
const X = '\x1b[0m';    // reset

let pass = 0;
let fail = 0;

function ok(name, fn) {
  try {
    fn();
    console.log(`  ${G}✓${X} ${name}`);
    pass++;
  } catch (err) {
    console.log(`  ${R}✗${X} ${name}`);
    console.log(`      ${R}→ ${err.message}${X}`);
    fail++;
  }
}

function eq(actual, expected, label = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(`${label ? label + ': ' : ''}expected ${e}, got ${a}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

// ─── Load fixtures ────────────────────────────────────────────────────────────
const priceData    = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'sample-data/price-rule.json'),     'utf8'));
const expectedRemap = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'sample-data/expected-remap.json'), 'utf8'));

const HARDCODED_ID = '01t5e000003zXjmAAE';  // PricebookEntry ID embedded in priceAction

// ─── Section 1: ID Remapper ───────────────────────────────────────────────────
console.log(`\n${B}[1] ID Remapper${X}`);

ok('detects hardcoded PricebookEntry ID in price action', () => {
  const findings = detectHardcodedIds(priceData.priceAction);
  const found = findings.find(f => f.value === HARDCODED_ID);
  assert(found, `${HARDCODED_ID} not found. Detected: ${findings.map(f => f.value).join(', ') || 'none'}`);
});

ok('infers PricebookEntry type from key prefix 01t', () => {
  const findings = detectHardcodedIds(priceData.priceAction);
  const found = findings.find(f => f.value === HARDCODED_ID);
  assert(found, 'ID not detected');
  eq(found.inferredType, 'PricebookEntry', 'inferredType');
});

ok('reports high confidence for 18-char ID', () => {
  const findings = detectHardcodedIds(priceData.priceAction);
  const found = findings.find(f => f.value === HARDCODED_ID);
  assert(found, 'ID not detected');
  eq(found.confidence, 'high', 'confidence');
  eq(found.length, 18, 'length');
});

ok('key prefix is 01t', () => {
  const findings = detectHardcodedIds(priceData.priceAction);
  const found = findings.find(f => f.value === HARDCODED_ID);
  assert(found, 'ID not detected');
  eq(found.keyPrefix, '01t', 'keyPrefix');
});

ok('expected-remap.json summary matches detected count', () => {
  const findings = detectHardcodedIds(priceData.priceAction);
  const relevantFindings = findings.filter(f => f.value === expectedRemap.hardcodedIds[0].sourceId);
  assert(relevantFindings.length >= 1, 'Expected ID not found in findings');
  eq(expectedRemap.summary.total, 1, 'expected-remap.summary.total');
  eq(expectedRemap.summary.remapped, 0, 'expected-remap.summary.remapped');
});

// ─── Section 2: Metadata Differ ──────────────────────────────────────────────
console.log(`\n${B}[2] Metadata Differ${X}`);

// Use mock-sf metadata — source has 2499.00, target has 2299.00
const srcXml = mockSf.source.getMetadata('PricebookEntry', 'LaptopPro_Standard');
const tgtXml = mockSf.target.getMetadata('PricebookEntry', 'LaptopPro_Standard');

ok('detects unitPrice drift (2499.00 vs 2299.00)', () => {
  const result = diffMetadata(srcXml, tgtXml, 'PricebookEntry.LaptopPro_Standard');
  eq(result.status, 'modified', 'status');
  assert(result.changes.length > 0, 'No changes reported');
  const priceChange = result.changes.find(
    c => c.source.includes('2499') || c.target.includes('2299')
  );
  assert(priceChange, 'unitPrice drift not found in changes: ' + JSON.stringify(result.changes));
});

ok('ignores volatile field createdById in diff', () => {
  const result = diffMetadata(srcXml, tgtXml, 'PricebookEntry.LaptopPro_Standard');
  const volatileHit = result.changes.find(
    c => c.source.includes('005000000000001') || c.target.includes('005000000000099')
  );
  assert(!volatileHit, 'createdById incorrectly flagged: ' + JSON.stringify(volatileHit));
});

ok('ignores volatile field lastModifiedDate in diff', () => {
  const result = diffMetadata(srcXml, tgtXml, 'PricebookEntry.LaptopPro_Standard');
  const dateHit = result.changes.find(
    c => c.source.includes('lastModifiedDate') || c.target.includes('lastModifiedDate')
  );
  assert(!dateHit, 'lastModifiedDate incorrectly flagged: ' + JSON.stringify(dateHit));
});

ok('reports identical for two matching XML strings', () => {
  const xml = `<?xml version="1.0"?>\n<Root>\n    <value>100</value>\n</Root>`;
  const result = diffMetadata(xml, xml, 'Root.Test');
  eq(result.status, 'identical', 'status');
  eq(result.changes.length, 0, 'changes.length');
});

ok('reports modified when non-volatile content differs', () => {
  const a = `<Root><price>100</price><createdById>USER1</createdById></Root>`;
  const b = `<Root><price>999</price><createdById>USER2</createdById></Root>`;
  const result = diffMetadata(a, b, 'Root.Test');
  eq(result.status, 'modified', 'status');
});

// ─── Section 3: Data Differ ───────────────────────────────────────────────────
console.log(`\n${B}[3] Data Differ${X}`);

const srcPriceActions = mockSf.source.query('SBQQ__PriceAction__c').records;
const tgtPriceActions = mockSf.target.query('SBQQ__PriceAction__c').records;

ok('source has 1 price action, target has 0', () => {
  eq(srcPriceActions.length, 1, 'source count');
  eq(tgtPriceActions.length, 0, 'target count');
});

ok('detects price action as "added" (missing in target)', () => {
  const diff = diffRecordSets(srcPriceActions, tgtPriceActions, 'SBQQ__ExternalId__c');
  eq(diff.added.length, 1, 'added.length');
  eq(diff.added[0].key, 'PRICE-ACTION-LAPTOP-VOL-001', 'added[0].key');
});

ok('skips system fields (CreatedById, LastModifiedDate) in record comparison', () => {
  const r1 = { Name: 'Rec', CreatedById: 'user1', LastModifiedDate: '2024-01-01', Val__c: 50 };
  const r2 = { Name: 'Rec', CreatedById: 'user2', LastModifiedDate: '2025-06-01', Val__c: 50 };
  const diff = diffRecordSets([r1], [r2], 'Name');
  eq(diff.modified.length, 0, 'modified.length (system fields should not cause modified)');
  eq(diff.identical, ['Rec'], 'identical');
});

ok('detects field-level value change in SBQQ__Discount__c', () => {
  const r1 = { SBQQ__ExternalId__c: 'T1', SBQQ__Discount__c: 10 };
  const r2 = { SBQQ__ExternalId__c: 'T1', SBQQ__Discount__c: 15 };
  const diff = diffRecordSets([r1], [r2], 'SBQQ__ExternalId__c');
  eq(diff.modified.length, 1, 'modified.length');
  const change = diff.modified[0].changes.find(c => c.field === 'SBQQ__Discount__c');
  assert(change, 'SBQQ__Discount__c change not found');
  eq(change.source, 10, 'source value');
  eq(change.target, 15, 'target value');
});

ok('flags null-delta change with isNullDelta: true', () => {
  const r1 = { SBQQ__ExternalId__c: 'T2', SBQQ__UpperBound__c: null };
  const r2 = { SBQQ__ExternalId__c: 'T2', SBQQ__UpperBound__c: 99 };
  const diff = diffRecordSets([r1], [r2], 'SBQQ__ExternalId__c');
  eq(diff.modified.length, 1, 'modified.length');
  const change = diff.modified[0].changes.find(c => c.field === 'SBQQ__UpperBound__c');
  assert(change, 'SBQQ__UpperBound__c change not found');
  eq(change.isNullDelta, true, 'isNullDelta');
});

// ─── Section 4: Validator ─────────────────────────────────────────────────────
console.log(`\n${B}[4] Validator${X}`);

ok('validates 18-char PricebookEntry ID format as valid', () => {
  const r = validateIdFormat(HARDCODED_ID);
  eq(r.valid, true, 'valid');
  eq(r.inferredType, 'PricebookEntry', 'inferredType');
  eq(r.keyPrefix, '01t', 'keyPrefix');
});

ok('rejects string of wrong length (8 chars)', () => {
  const r = validateIdFormat('tooShort');
  eq(r.valid, false, 'valid');
  assert(r.reason, 'reason should be set');
});

ok('rejects ID with special characters', () => {
  const r = validateIdFormat('01t5e000003zXjm!AE');
  eq(r.valid, false, 'valid');
});

ok('rejects non-string input', () => {
  const r = validateIdFormat(12345);
  eq(r.valid, false, 'valid');
});

// ─── Summary ──────────────────────────────────────────────────────────────────
const total = pass + fail;
console.log(`\n${'─'.repeat(45)}`);
if (fail === 0) {
  console.log(`${G}${B}All ${total} tests passed.${X}`);
  process.exit(0);
} else {
  console.log(`${R}${B}${fail} of ${total} tests failed.${X}`);
  process.exit(1);
}
