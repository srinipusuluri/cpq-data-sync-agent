#!/usr/bin/env bash
# CPQ Sync plugin — end-to-end validation harness.
# Loads sample-data/ (no real org connections) and runs all assertions.
#
# Usage:  bash tests/run-validation.sh
# Exit 0 = all pass, Exit 1 = one or more failures.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_DIR="$(dirname "$SCRIPT_DIR")"

G='\033[0;32m'    # green
R='\033[0;31m'    # red
B='\033[1m'       # bold
X='\033[0m'       # reset

pass_count=0
fail_count=0

json_ok() {
  local file="$1"
  if node -e "JSON.parse(require('fs').readFileSync('$file','utf8'))" 2>/dev/null; then
    echo -e "  ${G}✓${X} $file is valid JSON"
    pass_count=$((pass_count + 1))
  else
    echo -e "  ${R}✗${X} $file is invalid JSON or missing"
    fail_count=$((fail_count + 1))
  fi
}

echo ""
echo -e "${B}CPQ Sync Plugin — Validation Suite${X}"
echo "====================================="

# ── Verify Node.js ────────────────────────────────────────────────────────────
if ! command -v node &>/dev/null; then
  echo -e "${R}ERROR: Node.js is required (https://nodejs.org). Aborting.${X}"
  exit 1
fi

# Change to plugin root so require('./lib/...') resolves correctly
cd "$PLUGIN_DIR"

# ── [0] Sample data integrity ─────────────────────────────────────────────────
echo ""
echo -e "${B}[0] Sample Data Integrity${X}"

SAMPLE_FILES=(
  product.json
  options.json
  option-group.json
  price-rule.json
  discount-schedule.json
  expected-remap.json
)

all_json_valid=true
for f in "${SAMPLE_FILES[@]}"; do
  if [ -f "sample-data/$f" ]; then
    json_ok "sample-data/$f"
  else
    echo -e "  ${R}✗${X} sample-data/$f not found"
    ((fail_count++))
    all_json_valid=false
  fi
done

if [ "$all_json_valid" = false ]; then
  echo ""
  echo -e "${R}${B}Sample data integrity check failed. Aborting remaining tests.${X}"
  exit 1
fi

# ── [1–4] Core logic assertions (Node.js) ─────────────────────────────────────
node tests/assertions.js
NODE_EXIT=$?

# assertions.js prints its own section headers and summary line.
# Collect its exit code to combine with our JSON check results.

echo ""
echo "====================================="
if [ $NODE_EXIT -eq 0 ] && [ $fail_count -eq 0 ]; then
  echo -e "${G}${B}Validation complete — plugin is ready.${X}"
  exit 0
else
  echo -e "${R}${B}Validation failed — see errors above.${X}"
  exit 1
fi
