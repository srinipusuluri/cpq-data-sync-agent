'use strict';

/**
 * Mock Salesforce API layer for validation tests.
 * Reads sample-data/ files and returns them as if they were live SOQL/Metadata API responses.
 * Zero real org connections.
 */

const path = require('path');
const fs = require('fs');

const SAMPLE_DIR = path.join(__dirname, '..', 'sample-data');

function load(filename) {
  return JSON.parse(fs.readFileSync(path.join(SAMPLE_DIR, filename), 'utf8'));
}

// ─── Source org record responses ──────────────────────────────────────────────

function sourceRecords(sobject) {
  const priceData = load('price-rule.json');
  const discData  = load('discount-schedule.json');

  switch (sobject) {
    case 'Product2':
      return [load('product.json')];
    case 'SBQQ__ProductOption__c':
      return load('options.json');
    case 'SBQQ__ProductOptionGroup__c':
      return [load('option-group.json')];
    case 'SBQQ__PriceRule__c':
      return [priceData.priceRule];
    case 'SBQQ__PriceAction__c':
      return [priceData.priceAction];
    case 'SBQQ__DiscountSchedule__c':
      return [discData.schedule];
    case 'SBQQ__DiscountTier__c':
      return discData.tiers;
    default:
      return [];
  }
}

// Target org is identical to source EXCEPT the price action doesn't exist yet.
function targetRecords(sobject) {
  if (sobject === 'SBQQ__PriceAction__c') return [];
  return sourceRecords(sobject);
}

// ─── Metadata responses ───────────────────────────────────────────────────────

const SOURCE_METADATA = {
  'PricebookEntry.LaptopPro_Standard': `<?xml version="1.0" encoding="UTF-8"?>
<PricebookEntry xmlns="http://soap.sforce.com/2006/04/metadata">
    <isActive>true</isActive>
    <pricebook2Id>standard</pricebook2Id>
    <unitPrice>2499.00</unitPrice>
    <createdById>005000000000001AAA</createdById>
    <lastModifiedDate>2024-03-01T14:30:00Z</lastModifiedDate>
</PricebookEntry>`,
};

const TARGET_METADATA = {
  'PricebookEntry.LaptopPro_Standard': `<?xml version="1.0" encoding="UTF-8"?>
<PricebookEntry xmlns="http://soap.sforce.com/2006/04/metadata">
    <isActive>true</isActive>
    <pricebook2Id>standard</pricebook2Id>
    <unitPrice>2299.00</unitPrice>
    <createdById>005000000000099AAA</createdById>
    <lastModifiedDate>2025-01-15T09:00:00Z</lastModifiedDate>
</PricebookEntry>`,
};

// ─── Public API ───────────────────────────────────────────────────────────────

module.exports = {
  source: {
    query: (sobject) => {
      const records = sourceRecords(sobject);
      return { records, totalSize: records.length, done: true };
    },
    getMetadata: (type, name) => SOURCE_METADATA[`${type}.${name}`] ?? null,
  },
  target: {
    query: (sobject) => {
      const records = targetRecords(sobject);
      return { records, totalSize: records.length, done: true };
    },
    getMetadata: (type, name) => TARGET_METADATA[`${type}.${name}`] ?? null,
  },
};
