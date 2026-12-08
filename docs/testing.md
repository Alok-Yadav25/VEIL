# Testing

Use JDK 21 and Node 22.12+. Install dependencies with `npm ci` inside frontend and install Chromium with `npx --no-install playwright install chromium` if a compatible system Chrome is not available.

From the root, `bash scripts/test.sh` runs clean backend tests, frontend tests, TypeScript checks and browser tests. It does not silently skip browser tests. CI runs these checks plus unified packaging.

Separate commands:

```bash
cd backend
./mvnw clean test
```

```bash
cd frontend
npm test
npm run lint
npm run build
npm run test:e2e
```

Browser tests start a dedicated backend at 127.0.0.1:18081 and Vite at 127.0.0.1:5183, and create a temporary SQLite file. They do not reuse normal servers or databases. Keep those ports free. On macOS the config uses installed Google Chrome when available. PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH overrides the executable explicitly. Screenshots/traces are written to Playwright's test output directory rather than absolute machine paths.

Coverage includes real Studio encode/download/upload/extract, extraction route persistence, browser-only operation without API uploads, browser/backend text interoperability, local Ed25519, unit authenticated-framing failures, exact FEC capacity boundaries, and backend session history isolation. Component tests supplement these behaviors.

Backend test datasource configuration uses temporary files. Direct repository concurrency tests deliberately use local non-HTTP scope; HTTP isolation tests use two distinct mock sessions.

The benchmark is opt-in: run `./mvnw -Dtest=SteganographyBenchmarkRunner test` from backend. It uses a larger explicit pixel budget for its 2 GiB test JVM and overwrites docs/performance/results.csv. The standard test suite does not execute it. Historical benchmark results are not current deployment guarantees.
