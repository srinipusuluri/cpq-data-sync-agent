'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const LOG_DIR = path.join(os.homedir(), '.cpq-sync', 'logs');

function ensureLogDir() {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

function isoDate() {
  return new Date().toISOString().slice(0, 10);
}

function entry(level, operation, payload) {
  return JSON.stringify({
    ts: new Date().toISOString(),
    level,
    operation,
    payload: payload !== undefined ? payload : null
  });
}

function append(level, operation, payload) {
  try {
    ensureLogDir();
    const logFile = path.join(LOG_DIR, `cpq-sync-${isoDate()}.jsonl`);
    fs.appendFileSync(logFile, entry(level, operation, payload) + '\n', { mode: 0o600 });
  } catch {
    // Never throw from the audit logger — just drop the entry
  }

  if (process.env.CPQ_AUDIT_STDERR === '1') {
    process.stderr.write(`[${level.toUpperCase()}] ${operation} ${JSON.stringify(payload)}\n`);
  }
}

module.exports = {
  info:  (op, payload) => append('info',  op, payload),
  warn:  (op, payload) => append('warn',  op, payload),
  error: (op, payload) => append('error', op, payload),
  write: (op, payload) => append('write', op, payload),
};
