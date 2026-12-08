#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
(cd "$ROOT_DIR/backend" && ./mvnw clean test)
(cd "$ROOT_DIR/frontend" && npm test && npm run lint && npm run test:e2e)
echo "Backend, frontend, type checking, and browser suites passed."
