# VEIL

Password-protected image steganography with a React interface and a Java backend. Hide text or files in PNG/BMP carriers, download a PNG, and recover the contents with the original passphrase.

**Processing location matters:** standard mode sends images, payloads and passwords to the configured backend. Browser-only Studio mode processes text locally. Provenance key generation/signing happens in the browser. Neither visual concealment nor a clean statistical score proves that hidden data is undetectable.

## Start locally

Requirements: JDK 21 and Node.js 22.12+ (use `.nvmrc`). Maven 3.9.6 is downloaded by the committed wrapper on its first invocation.

```bash
cd frontend
npm ci
cd ..
bash scripts/dev.sh
```

Open **http://127.0.0.1:5173**. The backend defaults to **127.0.0.1:8080** and Vite proxies `/api` there. Stop the helper with Ctrl+C; it shuts down only its own child processes.

Manual startup in separate terminals, from the repository root:

```bash
cd backend
./mvnw spring-boot:run
```

```bash
cd frontend
npm run dev
```

On Windows use `backend\mvnw.cmd` and run the frontend separately. See [development setup](docs/development-setup.md) for configuration and troubleshooting.

## Features

- Text and file embedding with AES-256-GCM; Argon2id is the backend default.
- Keyed-scatter or sequential RGB LSB placement; experimental DCT placement for PNG output.
- Exact capacity estimates including filename, encryption and selected Reed-Solomon overhead.
- Optional balanced/high FEC, with bounded byte-error correction. It does not guarantee crop, resize or JPEG recovery.
- Independent primary/decoy text partitions. Public framing means this is not forensic proof of deniability.
- Browser-only text encoding with the backend-compatible v3 sequential/PBKDF2/no-FEC format.
- Shamir threshold sharing across 2-8 images per request. New shares hide their checksum salt until reconstruction; legacy VSSS shares remain readable.
- Browser-local Ed25519 signatures over exact file bytes, with downloadable manifests.
- Image comparison, bit-plane visualization and experimental pairs-of-values steganalysis.
- Browser-session-scoped SQLite history. There are no user accounts; losing the session loses access to its metadata.

## Workflow

1. Open Studio, choose the processing location before uploading, and select a PNG/BMP carrier.
2. Configure text/file payload, passphrase, placement and error correction. Browser mode supports opaque text carriers with sequential placement and no FEC.
3. Download the encoded PNG and preserve its exact pixels. Transfer it as an original file.
4. Open Extract Data, upload the PNG and enter the passphrase. Browser mode reads its supported sequential text format; standard mode handles other backend formats.

PNG/BMP are supported carrier uploads; output is PNG. Bundled photographic samples are converted to PNG before embedding. There is no password recovery or messaging/distribution service.

## Stack

Java 21, Spring Boot 4.2, Spring MVC/JDBC, SQLite, Bouncy Castle, OpenAPI; React 18, TypeScript, Tailwind, Vite 8, Vitest 5, Playwright. Node 22 is used by the container build and CI.

## Verify

```bash
cd frontend
npm ci
npx --no-install playwright install chromium
cd ..
bash scripts/test.sh
```

The browser suite starts separate servers on 5183/18081 and uses a temporary database. On macOS it can use installed Google Chrome; elsewhere install Playwright Chromium. `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` selects an explicit browser executable. Tests do not use the normal working database.

See [testing](docs/testing.md). CI runs the same suites plus unified packaging.

## Build and run a combined application

```bash
bash scripts/build.sh
java -jar backend/target/veil-backend-1.0.0.jar
```

The build copies frontend assets into the backend before packaging and runs backend tests. Open http://127.0.0.1:8080. Generated static assets are ignored by Git.

For a persistent local container:

```bash
docker compose up --build
```

Open http://127.0.0.1:10000. Compose mounts the `veil-data` volume for SQLite. The supplied free Render descriptor has ephemeral storage; use a persistent hosting configuration if metadata must survive container replacement. No cloud resources are created by these files.

## Configuration and limits

| Setting | Default |
| --- | --- |
| Backend `PORT` / `SERVER_ADDRESS` | `8080` / `127.0.0.1` |
| `SQLITE_DB_PATH` | `veil.db` relative to process directory |
| `VITE_API_BASE_URL` | `/api/v1` (build-time public config) |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:8080` (development only) |
| Decoded pixel budget | 4,194,304 pixels, checked before raster allocation |
| Maximum dimensions | 8192 per axis, also constrained by pixel budget |
| Payload policy | 10 MiB; actual carrier capacity is often smaller |
| Multipart limits | 25 MB per file / 30 MB per request |
| Concurrent heavy API requests | One; excess requests receive HTTP 429 |

CORS permits explicit local origins by default and exposes binary metadata headers. For separate hosting, configure trusted origins and session-cookie behavior deliberately; same-origin deployment is simplest. Public shared operation still needs appropriate network access controls for its intended audience; session history isolation is not an account/login system.

API health: `/api/v1/health`. OpenAPI: `/api/v1/api-docs`. Swagger: `/api/v1/swagger-ui.html`.

## Documentation

- [Fixes, cleanup and validation](docs/maintenance.md)
- [Architecture](docs/architecture.md), [API contract](docs/api-contract.md), [database](docs/database-design.md)
- [Cryptography](docs/cryptography.md), [payload format](docs/payload-format.md), [algorithms](docs/steganography-algorithm.md)
- [Threat model](docs/threat-model.md), [known limitations](docs/known-limitations.md)
- [Original detailed analysis](docs/architecture/VEIL_Comprehensive_Project_Report.md): retained as the baseline before this maintenance pass.

Historical research/benchmark documents are labeled as snapshots. Their earlier implementation directives and measurements do not override current code or verification.

## Interface examples

These referenced screenshots are retained for documentation; some predate the maintenance changes.

![Overview](docs/images/hero-dark.png)
![Light theme](docs/images/hero-light.png)
![Studio](docs/images/studio-workspace.png)
![Comparison](docs/images/pixel-inspection.png)
![Learning](docs/images/technical-faq.png)
<img src="docs/images/mobile-view.png" alt="Mobile view" width="320" />

## License

Apache License 2.0. See [LICENSE](LICENSE).
