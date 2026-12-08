# VEIL

**Password-protected image steganography, with a React workspace and a Java backend.**

VEIL hides encrypted text or files inside an image and recovers them with the original passphrase. It combines **steganography** (concealing data in an image) with **authenticated encryption** (protecting the contents and detecting tampering). The project also includes image inspection, threshold sharing, digital signatures, and learning tools for exploring how these techniques work.

[Live application](https://veil-20l2.onrender.com/) · [API documentation](https://veil-20l2.onrender.com/api/v1/swagger-ui.html) · [GitHub repository](https://github.com/Alok-Yadav25/VEIL) · [CI checks](https://github.com/Alok-Yadav25/VEIL/actions/workflows/ci.yml)

![VEIL overview in dark mode](docs/images/hero-dark.png)

> **Choose the processing location deliberately.** Standard mode sends your image, payload, and password to the configured backend. Browser-only Studio mode handles its supported text format locally. Image concealment does not guarantee that hidden data is undetectable.

## Contents

- [What the project does](#what-the-project-does)
- [Features and workspaces](#features-and-workspaces)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [How the processing works](#how-the-processing-works)
- [Using the application](#using-the-application)
- [Run locally](#run-locally)
- [Production build and Docker](#production-build-and-docker)
- [Deployment](#deployment)
- [Configuration and limits](#configuration-and-limits)
- [API overview](#api-overview)
- [Testing and development workflow](#testing-and-development-workflow)
- [Project structure](#project-structure)
- [Security, privacy, and limitations](#security-privacy-and-limitations)
- [Troubleshooting](#troubleshooting)
- [Documentation and screenshots](#documentation-and-screenshots)
- [Contributing and license](#contributing-and-license)

## What the project does

A typical VEIL operation starts with a PNG or BMP carrier image, a message or file, and a passphrase. VEIL encrypts the payload, embeds it in the carrier, and produces a downloadable PNG. Someone with the encoded image and the correct passphrase can recover the original contents.

The application is useful for learning about encrypted data hiding, testing image capacity and pixel changes, distributing a secret across several carriers, and signing files to detect later changes. It provides both a graphical interface and an HTTP API. It has no built-in messaging service, user accounts, password recovery, or file-delivery network; you distribute the output yourself.

**Supported carrier uploads:** PNG and BMP. **Encoded output:** PNG. Bundled photographic samples are converted to PNG by the browser before embedding. Preserve the downloaded image's pixels: screenshots, resizing, cropping, filters, and JPEG conversion can destroy the payload.

## Features and workspaces

| Workspace or feature | What it provides |
| --- | --- |
| Studio (`/studio`) | Encrypt and embed text or files; select placement and error correction; download the encoded PNG. |
| Extraction (`/extract`) | Recover text or a file with the original passphrase; report authenticated recovery. |
| Browser-only Studio | Local text encoding/extraction using WebCrypto and Canvas, without uploading the carrier or payload for processing. |
| Dual payloads | Independent primary and decoy text partitions with separate passphrases. Public framing limits deniability claims. |
| Multi-carrier sharing (`/sharding`) | Split a message into N password-encrypted image shares; reconstruct with at least K compatible shares and the passphrase. HTTP requests support 2–8 carriers. |
| Provenance (`/provenance`) | Generate Ed25519 keys, sign exact file bytes, export a manifest, and verify signatures locally in the browser. |
| Comparison (`/compare`) | Compare original and encoded images using visual differences, MSE, and PSNR. |
| Capacity and inspection (`/analyzer`, `/inspector`) | Inspect image properties and calculate usable capacity, including framing, encryption, filename, and FEC overhead. |
| Bit planes (`/bitplane`) | Explore individual image bit planes. |
| Security and learning (`/security`, `/learn`, `/faq`) | Review cryptographic settings, experimental statistical analysis, and explanations of the techniques. |
| History (`/history`) | Review operation metadata belonging to the current browser session. |
| Interface | Responsive layouts, light/dark themes, and a command palette opened with `Ctrl+K` or `Cmd+K`. |

### Standard and browser-only modes

| Property | Standard backend mode | Browser-only Studio mode |
| --- | --- | --- |
| Processing | Spring Boot backend | Browser WebCrypto and Canvas |
| Payload | Text or file | Text only |
| Carrier | PNG/BMP within configured limits | Opaque PNG/BMP within supported limits |
| Password derivation | Argon2id by default; PBKDF2 available through the API | PBKDF2-HMAC-SHA-256 |
| Encryption | AES-256-GCM | AES-256-GCM |
| Placement | Keyed scatter by default; sequential and experimental DCT available | Sequential RGB LSB |
| Error correction | None, balanced, or high Reed-Solomon | None |
| Extraction compatibility | Supported current and legacy backend formats; browser-generated v3 text | Supported v3 sequential/PBKDF2/no-FEC text |
| Carrier/payload processing uploads | Yes | No |

Browser-only describes the processing operation. The application and static assets still need to load; this project does not provide an installable offline PWA. Provenance signing is also browser-local, independently of Studio's processing selection.

## Technology stack

Versions below describe the checked-in project configuration; `frontend/package-lock.json` records resolved npm dependencies.

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | React 18.3, TypeScript 5.6 | Component interface, typed client models, and application state. |
| Frontend tooling | Vite 8.4, Node.js 22 | Development server, API proxy, and production bundles. |
| Styling and interaction | Tailwind CSS 3.4, Framer Motion 11, Lucide React | Styling, animation, and icons. |
| Browser processing | WebCrypto, Canvas, File/Blob APIs | Local cryptography, signatures, image pixel access, and downloads. |
| Backend | Java 21, Spring Boot 4.2, Spring MVC, Jakarta Validation | Synchronous HTTP APIs, validation, and orchestration. |
| Cryptography | Java cryptography APIs, Bouncy Castle 1.87 | AES-GCM, Argon2id, PBKDF2, HKDF, hashing, and signatures. |
| Steganography and sharing | Project implementations in Java/TypeScript | RGB LSB/scatter, experimental DCT, Reed-Solomon over GF(256), and Shamir sharing. |
| Persistence | SQLite JDBC 3.54, Spring JDBC/JdbcTemplate, HikariCP | Operation metadata, SQL access, and connection pooling. |
| API specification | springdoc-openapi 3.2 | Generated OpenAPI and Swagger UI. |
| Backend build/tests | Maven wrapper 3.9.6, JUnit/Spring test tools | Reproducible builds and backend regression tests. |
| Frontend tests | Vitest 5.1, Testing Library, Playwright 1.64 | Unit/component checks and real-browser workflows. |
| Packaging and hosting | Multi-stage Docker, Docker Compose, Render | Unified deployment and persistent local container storage. |
| Continuous integration | GitHub Actions | Dependency installation, tests, type checks, and production packaging. |

## Architecture

VEIL is a monorepo with a single-page frontend and a synchronous backend. Production packages the built frontend inside the Spring Boot application, so the interface and API share one origin.

```mermaid
flowchart LR
    User[Browser user] --> UI[React interface]
    UI -->|Standard mode: HTTPS multipart requests| API[Spring MVC controllers]
    API --> Services[Validation and application services]
    Services --> Engine[Crypto, FEC, and steganography]
    Services --> DB[(SQLite operation metadata)]
    Engine -->|Encoded PNG or recovered payload| UI
    UI -->|Browser-only text| Local[WebCrypto and Canvas]
    Local -->|Local PNG or recovered text| UI
    UI --> Sign[Local Ed25519 provenance]
```

- **Development:** Vite serves the UI on `127.0.0.1:5173` and proxies `/api` to Spring Boot on `127.0.0.1:8080`.
- **Unified JAR:** Spring Boot serves both the UI and API on port `8080` by default.
- **Docker/Render:** The same combined application runs in a Java 21 container. The container default port is `10000`; Render can supply `PORT`.
- **Persistence:** SQLite stores metadata through JdbcTemplate. It does not contain image, message, password, or key columns. Browser ownership is scoped to a hash of an HttpOnly session ID.
- **Execution:** Heavy API requests run synchronously with a whole-request concurrency limit. UI animations are not a stream of backend progress events.

## How the processing works

### Standard encoding

```mermaid
flowchart TD
    A[Carrier image, payload, passphrase, and options] --> B[Validate image metadata, request limits, and capacity]
    B --> C[Frame text or file with payload metadata]
    C --> D[Derive keys using fresh salt]
    D --> E[Encrypt with AES-256-GCM]
    E --> F[Apply selected Reed-Solomon error correction]
    F --> G[Embed header and body using selected placement]
    G --> H[Write PNG and reopen it]
    H --> I[Verify recovery and authenticated plaintext]
    I --> J[Return PNG and operation metadata]
```

The backend default uses Argon2id, keyed-scatter RGB LSB placement, and balanced Reed-Solomon error correction. AES-GCM uses a fresh nonce and authenticates the finalized version 3 public header as additional authenticated data. HKDF derives a separate embedding key. The normal encoding path verifies the serialized PNG before returning it, rather than assuming the in-memory pixels will survive output unchanged.

Sequential and keyed-scatter LSB methods modify low-order RGB bits. Scatter changes where body bits are placed using a password-derived key. Experimental DCT placement uses a separate transform-based strategy and still produces PNG output. FEC adds recoverable redundancy at the cost of capacity; it does not make arbitrary image edits safe.

### Extraction, sharing, and signatures

Extraction reads the public envelope, validates its sizes and options, recovers the embedded body, applies FEC decoding when present, and authenticates/decrypts it using the passphrase. Only successful authenticated recovery returns plaintext. The backend also supports legacy v1/v2 envelopes; browser extraction supports the narrower format in the mode table.

Threshold sharing first splits the protected secret into N shares. Each share is separately password-encrypted and embedded in its carrier. At least K valid shares from the same set are needed to reconstruct it. New VSS2 shares protect a random checksum salt within the shared record; legacy VSSS shares remain readable. See [cryptography](docs/cryptography.md) for the format distinctions.

Provenance uses SHA-256 and Ed25519 to sign a canonical statement about the exact file bytes, timestamp, and attribution. A valid signature detects changes relative to the signing key. It does not establish a verified human identity or camera origin; recipients must establish trust in the public key separately.

## Using the application

1. Open the [live application](https://veil-20l2.onrender.com/) or a local instance, then choose **Open the Studio**.
2. Select backend or browser-only processing **before uploading**. Choose a PNG/BMP carrier or a bundled sample.
3. Enter text or select a payload file in standard mode. Choose a strong passphrase and supported placement/FEC options. Check the capacity estimate.
4. Run embedding and download the resulting PNG. Keep the passphrase separately and transfer the image as an original file.
5. Open **Extract Data**, choose the matching processing mode, upload the encoded PNG, and enter the original passphrase. Read the recovered text or download the recovered file.

For sharing, open `/sharding`, select carriers and threshold K, create the shares, and keep at least K intact images for reconstruction. For provenance, open `/provenance`, keep the private key private, and distribute the signed file, manifest, and trusted public key to verifiers.

## Run locally

### Prerequisites

- **JDK 21**, available through `java` and `JAVA_HOME`.
- **Node.js 22.12 or newer within the supported Node 22 line** and npm. `.nvmrc` selects Node 22; the package also allows supported newer Node majors listed in `frontend/package.json`.
- **Git**, plus network access for the first npm and Maven dependency downloads.
- **Bash** for the helper scripts on macOS/Linux. Windows can run the services separately.
- **Docker with Compose** only if choosing the container workflow. No standalone database server or global Maven installation is required.

### Quick start on macOS/Linux

```bash
git clone https://github.com/Alok-Yadav25/VEIL.git
cd VEIL

# If nvm is installed:
nvm install
nvm use

cd frontend
npm ci
cd ..
bash scripts/dev.sh
```

If you do not use nvm, install a compatible Node version before `npm ci` and omit the two nvm commands. The committed Maven wrapper downloads Maven 3.9.6 on first use.

Open **http://127.0.0.1:5173**. The helper starts both services and stops its own child processes when you press **Ctrl+C**. It expects backend port `8080`; do not override `PORT` when using this helper.

### Start services separately

From the repository root, use two terminals:

```bash
# Terminal 1: backend
cd backend
./mvnw spring-boot:run
```

```bash
# Terminal 2: frontend
cd frontend
npm ci
npm run dev
```

On Windows, run `mvnw.cmd spring-boot:run` inside `backend` instead. Start the frontend separately using the same npm commands. The Bash helpers are optional.

Check the direct backend and the frontend proxy:

```bash
curl -fsS http://127.0.0.1:8080/api/v1/health
curl -fsS http://127.0.0.1:5173/api/v1/health
```

SQLite and its schema are initialized automatically. With the backend commands above, the default working database is `backend/veil.db`. Use `SQLITE_DB_PATH` to select another writable location.

## Production build and Docker

### Combined executable JAR

Install frontend dependencies first, then run from the repository root:

```bash
bash scripts/build.sh
java -jar backend/target/veil-backend-1.0.0.jar
```

Open **http://127.0.0.1:8080**. The build compiles the frontend, replaces generated backend static assets, and packages the executable JAR with backend tests. Frontend build output and generated backend static assets are ignored by Git. `npm run build` alone builds only the frontend, not the combined application.

### Local container with persistent SQLite

```bash
docker compose up --build
```

Open **http://127.0.0.1:10000**. Compose maps only the loopback port and mounts the named `veil-data` volume at `/app/data`. The Dockerfile builds the frontend and backend in separate stages, then runs the JAR as a non-root user with a 350 MiB Java heap and an HTTP health check.

```bash
docker compose down
```

The named database volume remains after ordinary `down`. `docker compose down -v` also deletes that volume and its database. Container assembly skips backend tests; run the test script or CI before publishing an image.

## Deployment

| Item | Current project setup |
| --- | --- |
| Public application | **https://veil-20l2.onrender.com/** |
| Hosting platform | Render web service, serving frontend and backend together. |
| Source repository | `Alok-Yadav25/VEIL`, branch `main`. |
| Build definition | Root `Dockerfile`; no separate frontend host is required. |
| Infrastructure descriptor | `render.yaml`, specifying Docker runtime, free plan, and Oregon region. |
| Health endpoint | https://veil-20l2.onrender.com/api/v1/health |
| OpenAPI / Swagger | `/api/v1/api-docs` / `/api/v1/swagger-ui.html` on the same host. |
| Database location | `/app/data/veil.db` in the supplied container configuration. |
| Verification pipeline | GitHub Actions workflow in `.github/workflows/ci.yml`. |

The existing deployment received the `main` updates during the latest deployment verification. For another deployment, connect the repository to Render, select the Docker runtime, and use the root Dockerfile or review `render.yaml` as a Blueprint. Configure auto-deploy explicitly for the desired branch; the GitHub Actions workflow verifies code but does not itself call Render's deployment API. Check the new deployment's health and application routes after publishing.

**Cold starts and persistence:** the supplied descriptor uses Render's free plan. Free web services sleep after 15 minutes without inbound traffic and can take about a minute to wake. Their local filesystem is ephemeral, so SQLite metadata can disappear on restarts, redeployments, or spin-down. Durable storage and an always-on service require a suitable hosting configuration. See [Render's free service documentation](https://render.com/docs/free#spinning-down-on-idle) and the [deployment guide](docs/architecture/free_deployment_guide.md).

**Loading improvements already included:** lazy-loaded feature routes, compressed text assets, a one-year immutable browser cache for content-hashed assets, locally hosted WOFF2 fonts, lazy secondary images, and immediate landing content. HTML revalidates and API responses use `no-store`. The maintenance build reduced the initial JavaScript bundle from 517,693 to 296,383 bytes (42.7%) before compression; this is a bundle-size comparison, not a guaranteed page-speed improvement. These changes cannot remove infrastructure wake-up time.

## Configuration and limits

Backend settings are defined in [application.yml](backend/src/main/resources/application.yml). Spring Boot environment variables can override them. Vite variables belong in `frontend/.env.local`; restart the development server or rebuild after changing them. Do not place secrets in `VITE_*` variables: they are public frontend configuration.

| Setting | Default or meaning |
| --- | --- |
| `PORT` | Backend `8080` locally; container default `10000`; Render may inject it. |
| `SERVER_ADDRESS` | `127.0.0.1` locally; `0.0.0.0` in the container. |
| `SQLITE_DB_PATH` | `veil.db` relative to the backend process working directory. |
| `SESSION_COOKIE_SECURE` | `false` locally; set appropriately for HTTPS hosting. Session cookies are HttpOnly and SameSite=Strict by default. |
| `VEIL_CORS_ALLOWED_ORIGINS` | Override the explicit local frontend origins when intentionally hosting UI/API separately. |
| `VITE_API_BASE_URL` | `/api/v1`; public, build-time API base URL. |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:8080`; used only by the Vite development proxy. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` | Optional explicit browser executable for browser tests. |

For example, a separately hosted frontend can set:

```dotenv
VITE_API_BASE_URL=https://your-backend.example/api/v1
```

Same-origin hosting is simplest. Separate hosting also requires trusted CORS origins, credential handling, and an intentional session-cookie policy; changing the API URL alone does not configure those server-side settings.

| Resource policy | Default |
| --- | --- |
| Decoded pixel budget | 4,194,304 pixels, checked before raster allocation. |
| Maximum width / height | 8192 pixels per axis, also constrained by the total pixel budget. |
| Payload policy | 10 MiB; actual image capacity is usually smaller and includes protocol overhead. |
| Multipart upload limits | 25 MB per file / 30 MB per request in Spring configuration. |
| Heavy API concurrency | One request at a time; excess requests return `429` with `Retry-After`. |
| Sharing | 2–8 carriers per HTTP split request; aggregate upload limits still apply. |
| Session inactivity timeout | 8 hours; server-side sessions are held in memory. |

## API overview

The base path is **`/api/v1`**. Use the [live Swagger UI](https://veil-20l2.onrender.com/api/v1/swagger-ui.html) or [API contract](docs/api-contract.md) for full field and response definitions.

| Method | Path after `/api/v1` | Purpose |
| --- | --- | --- |
| `GET` | `/health`, `/security/info` | Availability and configured security information. |
| `POST` | `/images/analyze`, `/images/inspect` | Capacity and image analysis. |
| `POST` | `/steganography/encode/text`, `/steganography/encode/file` | Encode and return JSON with image data. |
| `POST` | `/steganography/encode/text/binary`, `/steganography/encode/file/binary` | Return the encoded PNG directly with metadata headers. |
| `POST` | `/steganography/extract` | Recover an authenticated text/file payload. |
| `POST` | `/steganography/encode/dual`, `/steganography/extract/dual` | Independent primary/decoy operations. |
| `POST` | `/steganography/sharding/split`, `/steganography/sharding/combine` | Create or reconstruct image shares. |
| `POST` | `/steganography/compare`, `/steganalysis/analyze` | Image differences and experimental statistics. |
| `GET` / `POST` | `/provenance/keypair` / `/provenance/sign`, `/provenance/verify` | Trusted-server provenance APIs; the UI uses browser-local cryptography instead. |
| `GET`, `DELETE` | `/history`, `/history/{id}` | Session-scoped metadata lookup and deletion. |

Normal encode requests use `multipart/form-data`: `image`, `password`, and either `message` or `payloadFile`. Options are `strategyCode` (`1` sequential, `2` scatter, `3` experimental DCT), `kdfId` (`1` PBKDF2, `2` Argon2id), and `fecMode` (`0` none, `1` balanced, `2` high). Defaults are `2`, `2`, and `1` respectively.

Invalid input generally returns `400`, oversized requests `413`, and exhausted processing capacity `429`. Missing routes retain `404` and unsupported methods `405`. API clients needing persistent history must preserve the session cookie; trusted cross-origin browser clients include credentials.

## Testing and development workflow

Install dependencies and a browser before running the full suite:

```bash
cd frontend
npm ci
npx --no-install playwright install chromium
cd ..
bash scripts/test.sh
```

On Linux CI, install browser system dependencies with `npx --no-install playwright install --with-deps chromium`. On macOS, the browser configuration can use installed Google Chrome. Browser tests start dedicated services on `127.0.0.1:5183` and `127.0.0.1:18081`, use temporary SQLite databases, and do not reuse normal development servers.

| Check | Command | Scope |
| --- | --- | --- |
| Backend | `cd backend && ./mvnw clean test` | Cryptography/framing, capacity, sharing, repository behavior, request/session isolation, and integration tests. |
| Frontend | `cd frontend && npm test` | Vitest unit/component tests. |
| Type checking | `cd frontend && npm run lint` | TypeScript build checks, including unused locals/parameters; this script is not ESLint. |
| Browser workflows | `cd frontend && npm run test:e2e` | Real encode/download/extract, browser/backend interoperability, sharing, provenance, and responsive workspaces. |
| Unified production build | `bash scripts/build.sh` | Frontend build, static asset integration, and backend packaging/tests. |

The latest maintenance validation passed **70 backend tests, 22 frontend tests, and 5 browser tests**, plus type checking and unified packaging. This is a recorded result, not an assertion that every possible defect has been ruled out. See [maintenance and validation](docs/maintenance.md) and [testing](docs/testing.md).

The normal change workflow is: install dependencies → start locally → make the change → run relevant checks → run the full suite for functional changes → build the combined application → review the diff → commit and push. GitHub Actions repeats the test and build commands on pushes and pull requests. The opt-in benchmark is separate; historical benchmark measurements are not deployment guarantees.

## Project structure

```text
VEIL/
├── frontend/
│   ├── src/app/                  # App shell wiring, routes, providers
│   ├── src/components/           # Shared interface components
│   ├── src/features/             # Studio, sharing, provenance, history, tools
│   ├── src/services/             # Typed API client and error handling
│   ├── src/utils/                # Browser steganography, capacity, provenance
│   ├── src/tests/                # Unit and component tests
│   ├── public/                   # Referenced brand assets and sample carriers
│   └── tests/                    # Playwright workflows and carrier fixture
├── backend/
│   ├── src/main/java/com/veil/
│   │   ├── controller/           # HTTP endpoints and SPA route forwarding
│   │   ├── service/              # Encoding/extraction and application services
│   │   ├── crypto/               # AES-GCM, Argon2id, PBKDF2, HKDF
│   │   ├── steganography/        # Sequential/scatter LSB and experimental DCT
│   │   ├── fec/                  # Reed-Solomon and GF(256) operations
│   │   ├── sharing/              # Shamir shares and multi-carrier orchestration
│   │   ├── deniability/          # Dual-payload partitions
│   │   ├── provenance/           # Trusted-server signing/verification
│   │   ├── image/                # Validation, capacity, and image metrics
│   │   ├── payload/              # Versioned envelope and plaintext framing
│   │   ├── repository/           # Session-scoped SQLite access
│   │   └── config/               # Database, CORS, caching, request limits
│   ├── src/main/resources/       # Configuration and database schema
│   └── src/test/                 # Backend tests and isolated test configuration
├── docs/                         # Architecture, security, API, research, screenshots
├── scripts/                      # Development, testing, and combined build helpers
├── .github/workflows/ci.yml      # Automated verification
├── Dockerfile                    # Multi-stage production container
├── compose.yaml                  # Local container and persistent database volume
├── render.yaml                   # Render deployment descriptor
└── .nvmrc                        # Development Node version
```

## Security, privacy, and limitations

- **Trust boundary:** standard processing gives the configured backend access to the plaintext, carrier, and passphrase. Browser-only text and browser provenance avoid those processing uploads. This is not a claim of zero retention across hosting logs, temporary files, or runtime memory.
- **Discoverable framing:** the public header contains a VEIL signature and algorithm metadata. Password protection does not hide the fact that a recognized envelope may exist. Dual payloads do not prove forensic deniability.
- **Image preservation:** use the original encoded PNG. FEC handles bounded byte errors; it does not guarantee survival through social-media recompression, JPEG, cropping, resizing, or color changes.
- **Capacity:** encryption, filenames, envelopes, and FEC reduce usable capacity. More FEC uses more space. The application's selected-mode estimate is more useful than a raw pixel-count formula.
- **Sessions and storage:** history stores filenames, sizes, status, timing, and other metadata, not payload/password columns. Session isolation is not authentication. Losing the cookie or restarting the server loses access to that session history even if SQLite remains on disk.
- **Experimental tools:** DCT placement and statistical steganalysis are experimental. A low anomaly score or high PSNR is not proof of security or undetectability. The project does not claim an independent security audit.
- **Operational access:** the current code has no accounts or full public-service access-control system. Operators must choose appropriate network controls, storage, and hosting policies.
- **Key and passphrase management:** there is no recovery mechanism for forgotten passphrases or lost signing keys. A signature proves possession of its signing key, not a person's identity.

Read the [threat model](docs/threat-model.md), [cryptographic details](docs/cryptography.md), and [known limitations](docs/known-limitations.md) before handling sensitive data.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Live page opens slowly after inactivity | Render's free service may be waking. Asset optimizations do not prevent free-plan sleep. |
| Frontend loads but API requests fail | Start the backend; check `/api/v1/health`, port `8080`, and the Vite proxy target. |
| Java cannot compile for release 21 | Check `java -version`, `JAVA_HOME`, and `./mvnw -version` inside `backend`. |
| npm/Vite reports an unsupported engine | Select Node 22.12+ in the supported Node 22 line, then run `npm ci`. On Apple Silicon, check that the native Node installation is first in `PATH`. |
| Port already in use | Stop the conflicting development process. The helper uses `5173/8080`; browser tests require `5183/18081`. |
| Browser tests cannot launch | Install Playwright Chromium or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a compatible browser executable. |
| Payload does not fit | Use a larger image within limits, a smaller payload, or less FEC. File naming and encryption also consume capacity. |
| Image rejected despite a small compressed file | Limits apply to decoded dimensions/pixels as well as upload bytes. Browser embedding also requires an opaque carrier. |
| Extraction fails | Check passphrase, processing-format compatibility, and that the exact encoded PNG has not been edited or recompressed. |
| HTTP `429` | Another heavy operation is running; wait for the supplied `Retry-After` interval. |
| History is empty after restart | Sessions are in memory; free Render storage is also ephemeral. A persistent SQLite volume alone does not preserve browser sessions. |
| Frontend changes are absent from the JAR | Run `bash scripts/build.sh`; a Maven-only build does not rebuild the frontend. |

## Documentation and screenshots

| Guide | Contents |
| --- | --- |
| [Development setup](docs/development-setup.md) | Local commands, environment setup, and platform notes. |
| [Architecture](docs/architecture.md) | Runtime boundaries and component responsibilities. |
| [API contract](docs/api-contract.md) | Endpoints, multipart fields, and response behavior. |
| [Database design](docs/database-design.md) | SQLite schema, migration, and session ownership. |
| [Cryptography](docs/cryptography.md) | Key derivation, encryption, authenticated framing, and signatures. |
| [Payload format](docs/payload-format.md) | Binary envelopes and compatibility. |
| [Steganography algorithms](docs/steganography-algorithm.md) | Placement strategies and capacity behavior. |
| [Threat model](docs/threat-model.md) / [known limitations](docs/known-limitations.md) | Security assumptions and unsupported guarantees. |
| [Testing](docs/testing.md) | Suite commands, isolation, and browser requirements. |
| [Maintenance record](docs/maintenance.md) | Fixes, cleanup, loading improvements, and validation evidence. |
| [Deployment guide](docs/architecture/free_deployment_guide.md) | Container hosting and free-tier tradeoffs. |
| [Original comprehensive analysis](docs/architecture/VEIL_Comprehensive_Project_Report.md) | Historical baseline before the maintenance changes. |

Research and benchmark documents describe their recorded snapshots; current code and maintained guides take precedence over older implementation descriptions. Screenshots below illustrate the interface and may predate the latest controls.

<details>
<summary>View interface screenshots</summary>

**Light theme**

![VEIL light theme](docs/images/hero-light.png)

**Studio**

![Studio workspace](docs/images/studio-workspace.png)

**Image comparison**

![Pixel inspection and comparison](docs/images/pixel-inspection.png)

**Learning workspace**

![Technical learning interface](docs/images/technical-faq.png)

**Mobile layout**

<img src="docs/images/mobile-view.png" alt="VEIL mobile layout" width="320" />

</details>

## Contributing and license

Open an [issue](https://github.com/Alok-Yadav25/VEIL/issues) describing a reproducible problem or proposed improvement. For a code change, use a branch, add meaningful regression coverage when behavior changes, run the relevant checks, and submit a pull request. Update the documentation when changing public behavior, formats, limits, or setup.

The project is licensed under **Apache License 2.0**; see [LICENSE](LICENSE). Bundled self-hosted fonts have their original **SIL Open Font License** notices in [docs/licenses](docs/licenses/).
