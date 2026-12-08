#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
(cd "$ROOT_DIR/frontend" && npm run build)
# Only generated static resources are replaced; source assets remain in frontend/.
mkdir -p "$ROOT_DIR/backend/src/main/resources/static"
find "$ROOT_DIR/backend/src/main/resources/static" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
cp -R "$ROOT_DIR/frontend/dist/." "$ROOT_DIR/backend/src/main/resources/static/"
(cd "$ROOT_DIR/backend" && ./mvnw clean package)
echo "Built combined application: backend/target/veil-backend-1.0.0.jar"
