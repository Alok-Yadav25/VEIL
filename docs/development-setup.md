# Development setup

Use JDK 21 and Node 22.12+ (`.nvmrc` selects Node 22). The committed Maven wrapper downloads Maven 3.9.6; no system Maven or database server is required. Initial dependency downloads need network access.

From the repository root:

```bash
cd frontend
npm ci
cd ..
bash scripts/dev.sh
```

Open http://127.0.0.1:5173. The backend binds to 127.0.0.1:8080 by default, and Vite proxies `/api` there. The helper rejects a different PORT because its default proxy targets 8080. Ctrl+C stops its own process tree.

For manual startup, run `./mvnw spring-boot:run` from `backend/` and `npm run dev` from `frontend/` in separate terminals. On Windows use `mvnw.cmd`; PowerShell environment overrides use `$env:PORT = "8080"` before the command.

Check both paths:

```bash
curl -fsS http://127.0.0.1:8080/api/v1/health
curl -fsS http://127.0.0.1:5173/api/v1/health
```

SQLite defaults to `veil.db` relative to the backend working directory. Override `SQLITE_DB_PATH` with an absolute writable path. Existing rows are preserved during migration; pre-session rows are not exposed through browser history.

`frontend/.env.local` may set `VITE_API_BASE_URL=https://your-server.example/api/v1`. This value is public and embedded at build time. For local alternate backend ports use `VITE_API_PROXY_TARGET`. Restart Vite after changing environment files. Same-origin hosting avoids cross-site cookie restrictions.

Standard Studio uploads secrets/passwords to the configured backend. Browser-only text mode skips carrier preflight and encoding/extraction uploads. Provenance signing is browser-local. See the threat model for processing boundaries.

`bash scripts/build.sh` creates a combined JAR including frontend assets and runs backend tests. `docker compose up --build` provides a persistent local deployment at port 10000.

If Node reports an architecture error on Apple Silicon, ensure the arm64 Node installation is first in PATH. If Java compilation cannot target 21, check JAVA_HOME and `./mvnw -version`. If Chromium is absent, run `npx --no-install playwright install chromium` inside frontend. Browser tests manage dedicated servers and must have ports 5183/18081 free.
