# VEIL — Comprehensive Project Analysis Report

> Baseline snapshot before the maintenance changes. For the current implementation and verification, see [maintenance](../maintenance.md), [setup](../development-setup.md), and the root README. The accompanying PDF preserves this original analysis.

**Reviewed:** 8 December 2026

**Source revision:** `27befb80f1a182f528f5aa6117c6227b7eaea10c`

**Declared version:** `1.0.0` · **License:** Apache License 2.0

This report describes the checked-out implementation, its workflows, setup, and limitations. Evidence includes source inspection, clean backend tests, frontend tests/build, and local HTTP checks. It replaces the earlier report at this location. A public deployment, a fresh-clone dependency installation, and Docker execution were not verified.

## Contents

1. [Project overview](#1-project-overview)
2. [Technology stack](#2-technology-stack)
3. [Architecture](#3-architecture)
4. [Repository structure](#4-repository-structure)
5. [Features and availability](#5-features-and-availability)
6. [User workflows](#6-user-workflows)
7. [Encoding and extraction internals](#7-encoding-and-extraction-internals)
8. [Cryptography and payload formats](#8-cryptography-and-payload-formats)
9. [Embedding methods and capacity](#9-embedding-methods-and-capacity)
10. [Advanced features](#10-advanced-features)
11. [Frontend implementation](#11-frontend-implementation)
12. [Database and data lifecycle](#12-database-and-data-lifecycle)
13. [REST API](#13-rest-api)
14. [Running locally](#14-running-locally)
15. [Configuration](#15-configuration)
16. [Build and deployment](#16-build-and-deployment)
17. [Tests and verification](#17-tests-and-verification)
18. [Performance and resource behavior](#18-performance-and-resource-behavior)
19. [Security and trust boundaries](#19-security-and-trust-boundaries)
20. [Findings and priorities](#20-findings-and-priorities)
21. [Troubleshooting](#21-troubleshooting)
22. [Development workflow and source guide](#22-development-workflow-and-source-guide)
23. [Glossary](#23-glossary)

## 1. Project overview

VEIL is a full-stack image steganography application. It encrypts a text message or file with a password, embeds the encrypted bytes into an image, and returns a PNG. A recipient can upload that unchanged image and use the same password to recover the original contents.

It combines two different protections:

- **Encryption** protects the contents. The backend uses authenticated AES-256-GCM.
- **Steganography** places those encrypted contents inside an apparently ordinary image. The default strategy modifies selected RGB channels' least significant bits.

```text
Image + message/file + password
              ↓
   Encryption and image embedding
              ↓
      Download encoded PNG
              ↓
   Transfer the original PNG file
              ↓
Encoded PNG + original password
              ↓
 Authenticated message/file recovery
```

The application also offers image comparison, capacity analysis, bit-plane visualization, statistical steganalysis, threshold secret sharing across images, and Ed25519 signatures for image files.

The best-supported description is a **single-service steganography application with a React interface and advanced cryptographic utilities**. It is useful for learning, controlled confidential-payload exchange, and image/cryptography experiments. It does not provide a messaging network, account system, password recovery, or proof that hidden data is forensically undetectable.

The sender chooses a carrier, payload, and password. The recipient needs the resulting image and password. Users arrange delivery themselves; VEIL does not distribute either. Losing the password or sufficiently changing the encoded image can make recovery impossible.

The normal local encode/extract pipeline passed clean tests and live API round trips during this review. That functional evidence does not establish an independently audited security product or reliable operation at all configured size limits.

Sources: [README](../../README.md), [main service](../../backend/src/main/java/com/veil/service/SteganographyService.java).

## 2. Technology stack

Versions describe repository declarations, not the latest available releases.

| Layer | Technology | Version / purpose |
| --- | --- | --- |
| Backend language | Java | Target release 21; review ran with Java 22.0.2. |
| Backend framework | Spring Boot | `3.3.4`; dependency injection, configuration, embedded servlet server. |
| HTTP layer | Spring MVC | REST controllers, multipart uploads, JSON/binary responses. |
| Validation | Spring Boot validation starter | Validation support and centralized error handling. |
| Database access | Spring JDBC / JdbcTemplate | Direct parameterized SQL; no JPA/Hibernate layer. |
| Pool | HikariCP | Maximum five database connections. |
| Database | SQLite JDBC | `3.46.1.0`; operation metadata. |
| Crypto provider | Bouncy Castle | `bcprov-jdk18on:1.78.1`; Argon2id. |
| Platform cryptography | Java security/JCA | AES-GCM, PBKDF2, HKDF/HMAC support, SHA-256, SecureRandom, Ed25519. |
| Image processing | AWT and ImageIO | Raster manipulation, PNG/BMP reading, PNG writing. |
| API documentation | springdoc OpenAPI | `2.6.0`; OpenAPI schema and Swagger UI. |
| Backend build | Maven | Local wrapper configuration and Docker reference `3.9.6`. |
| Frontend language | TypeScript | Declared `^5.6.3`; strict checking enabled. |
| UI framework | React / React DOM | Declared `^18.3.1`. |
| Frontend bundler | Vite | Declared `^5.4.8`; installed build used `5.4.21`. |
| Styling | Tailwind CSS, PostCSS, Autoprefixer | Tailwind declared `^3.4.13`, plus custom CSS. |
| Animation/icons | Framer Motion, Lucide React | Motion effects and interface icons. |
| Class utilities | clsx, tailwind-merge | Conditional/merged styling. |
| API client | Browser Fetch API | FormData, JSON, PNG Blobs. |
| Browser processing | Canvas, WebCrypto | Samples/bit planes and a separate offline engine. |
| Backend testing | JUnit 5, Spring Boot Test, Mockito, AssertJ | Unit, service, repository, and MockMvc checks. |
| Frontend testing | Vitest, Testing Library, jsdom | Component/UI tests; installed Vitest was `2.1.9`. |
| Browser testing | Playwright | Declared `^1.64.1`; Chromium configuration. |
| Packaging | Multi-stage Docker | Node 20 build stage and Java 21 build/runtime stages. |

No Redis, object store, message queue, external database server, or cloud API key is required by the current implementation. No Spring Security/user identity subsystem is configured. Frontend routing uses React state and the browser History API rather than React Router.

Sources: [pom.xml](../../backend/pom.xml), [package.json](../../frontend/package.json), [Vite config](../../frontend/vite.config.ts), [Dockerfile](../../Dockerfile).

## 3. Architecture

The backend is layered: controllers accept requests, services orchestrate work, specialized modules perform cryptography/image processing, and a repository writes metadata. The frontend groups screens by feature.

```mermaid
flowchart TD
    U[User browser] --> R[React interface]
    R --> F[Fetch API client]
    F -->|Multipart /api/v1 requests| C[Spring MVC controllers]
    C --> S[Application services]
    S --> I[Image validation and processing]
    S --> K[Key derivation and AES-GCM]
    S --> P[Payload codec and Reed-Solomon]
    S --> E[Embedding and extraction strategies]
    S --> H[History service]
    H --> J[JdbcTemplate repository]
    J --> D[(SQLite metadata)]
    S -->|PNG or JSON| F
```

Requests execute synchronously. There is no background queue or progress subscription. The Studio's processing animation represents frontend stages around an HTTP request; it does not receive live per-stage progress from the backend.

**Development:** browser → Vite at `127.0.0.1:5173` → `/api` proxy → backend at `127.0.0.1:8080`, when explicitly configured.

**Combined container:** browser → Spring Boot, default port `10000` → static React files and API in one process → SQLite at `/app/data/veil.db`.

**Important mismatch:** the backend defaults to port `10000` and bind address `0.0.0.0`. Vite expects port `8080`. The development helper prints `8080` but does not set it. Working local commands are provided in section 14.

Sources: [application.yml](../../backend/src/main/resources/application.yml), [Vite proxy](../../frontend/vite.config.ts), [dev helper](../../scripts/dev.sh), [API client](../../frontend/src/services/api.ts).

## 4. Repository structure

```text
VEIL/
├── backend/
│   ├── pom.xml, mvnw, mvnw.cmd
│   └── src/
│       ├── main/java/com/veil/
│       │   ├── config/          Database, CORS, properties, OpenAPI
│       │   ├── controller/      REST endpoints and SPA forwarding
│       │   ├── crypto/          AES-GCM, Argon2id, PBKDF2, HKDF
│       │   ├── deniability/     Independent primary/decoy partitions
│       │   ├── dto/             API response records
│       │   ├── exception/       Application errors and HTTP translation
│       │   ├── fec/             GF(256) and Reed-Solomon
│       │   ├── image/           Validation, normalization, capacity, diff
│       │   ├── model/           Operation metadata/enums
│       │   ├── payload/         Plaintext/encrypted binary framing
│       │   ├── provenance/      Ed25519 image-file signing
│       │   ├── repository/      SQLite access
│       │   ├── service/         Workflow orchestration
│       │   ├── sharing/         Shamir shares and multi-carrier workflow
│       │   ├── steganography/   Sequential/scatter LSB and DCT
│       │   └── util/            Filename, checksum, hex helpers
│       ├── main/resources/     application.yml, schema.sql
│       └── test/java/com/veil/  Tests and benchmark runner
├── frontend/
│   ├── package.json, package-lock.json
│   ├── public/                 Brand/sample assets
│   ├── src/
│   │   ├── app/                Navigation and providers
│   │   ├── components/         Shared controls/layouts/studio visuals
│   │   ├── features/           Workspaces
│   │   ├── services/api.ts     HTTP client
│   │   ├── types/              TypeScript contracts
│   │   ├── utils/              Samples and offline engine
│   │   └── tests/              Vitest tests
│   └── tests/                  Playwright specs and fixture PNG
├── docs/                       Architecture, algorithms, research, images
├── scripts/                    Development/build/test helpers
├── Dockerfile, render.yaml
├── README.md
└── LICENSE
```

## 5. Features and availability

Implemented code, current UI exposure, and demonstrated reliability are different things.

| Capability | Implementation and current exposure |
| --- | --- |
| Hide text/files | Active Studio and API; live round trips verified. |
| Extract text/files | Active Studio and API; password/authentication handling verified. |
| Carrier preflight | Studio and Capacity Analyzer; estimates have strategy/FEC limitations. |
| Image comparison | Compare Images and API; changed pixels, MSE, PSNR, diff mask. |
| Bit-plane visualization | Bit-Plane Slicer; browser Canvas. |
| Steganalysis | API and reusable inspector component; experimental statistical interpretation. |
| History | Shared backend metadata, filters, deletion; no user ownership. |
| Secret sharding | Active multi-carrier workspace and API. |
| Image provenance | Active signing/verifying workspace and API. |
| Sequential LSB | Backend/API support; current Studio sends default scatter requests. |
| Keyed scatter LSB | Default active Studio/backend behavior. |
| DCT strategy | Backend/API and older encoder component; not an active main Studio option. |
| Dual primary/decoy payload | API and older encoder component; not exposed in current Studio. |
| Browser-only encoding | Separate engine used by older components; confirmed defect, section 20. |
| Themes/settings/learning | Available through current app navigation. |

`App.tsx` renders `StudioWorkspace` for hiding/extraction. It does not import the older `HideDataWorkspace` or `ExtractDataWorkspace`, where offline and dual-mode controls exist. Therefore those older controls should not be described as available in the current main interface.

Sources: [App](../../frontend/src/app/App.tsx), [current Studio](../../frontend/src/features/studio/StudioWorkspace.tsx), older encoder (retired during maintenance), older extractor (retired during maintenance).

## 6. User workflows

### Hide a message or file

1. Start the frontend/backend and choose Hide Data/Studio.
2. Upload a PNG/BMP carrier or choose a generated sample.
3. The browser reads dimensions and uploads the carrier for backend preflight.
4. Continue to configuration and choose text or a file.
5. Enter and confirm a password.
6. Submit encryption/embedding.
7. Review the result and image metrics.
8. Download and preserve the encoded PNG.

The backend rejects JPEG inputs. Bundled samples are different: `sampleCarriers.ts` draws photographic JPEG assets onto Canvas and creates a new PNG before embedding. Converting before embedding is distinct from recompressing an already encoded carrier.

### Extract a payload

1. Select Extract Data through navigation.
2. Upload the encoded PNG.
3. Enter the original password and submit.
4. View recovered text or download the file.

The envelope tells the backend which strategy/KDF to use. Wrong passwords and unauthenticated data are rejected. The normal path does not return partially decrypted unauthenticated plaintext.

### Compare and inspect

Compare an original and encoded image of equal dimensions. MSE measures average squared RGB differences; PSNR expresses a signal-to-distortion ratio. The diff mask shows modified positions. High PSNR describes visual fidelity, not secrecy or resistance to detection.

Use Capacity Analyzer/Image Inspector for carrier properties, and Bit-Plane Slicer to visualize individual color bits. Their output helps exploration but is not a forensic certification.

### Sharding and provenance

For sharding, supply N carriers, a threshold K, message, and password. Download all share images. Reconstruction needs at least K distinct compatible shares and the password.

For provenance, generate/provide an Ed25519 key pair, sign a file, and retain the manifest. Verification needs the file, public key, signature, timestamp, and attribution. Signing currently sends the private key to the backend.

## 7. Encoding and extraction internals

### Backend encoding

```mermaid
flowchart LR
    A[Validate image] --> B[Serialize plaintext]
    B --> C[Random salt and nonce]
    C --> D[Argon2id and HKDF]
    D --> E[Build header and AES-GCM encrypt]
    E --> F[Apply FEC]
    F --> G[Embed bytes]
    G --> H[Write and reopen PNG]
    H --> I[Verify extraction and FEC]
    I --> J[Metrics and history]
```

The controller reads multipart data and converts the password String to a temporary character array. `SteganographyService` then:

1. Sanitizes the filename, validates PNG/BMP signature bytes, decodes with ImageIO, validates dimensions, and normalizes RGB/ARGB.
2. Serializes the inner payload containing version, type, filename, and content.
3. Generates a fresh salt and nonce.
4. Derives the AES master key and an independent embedding key.
5. Calculates encrypted/FEC lengths and builds the public header.
6. Encrypts with AES-GCM using the header as associated authenticated data (AAD).
7. Applies optional Reed-Solomon to ciphertext plus authentication tag.
8. Embeds header/body using the requested strategy and writes PNG bytes.
9. Reopens the PNG, extracts the encoded ciphertext, compares it, and verifies FEC decoding against the original ciphertext.
10. Calculates image metrics, attempts history persistence, and returns PNG or JSON/base64.

The normal encode-time recoverability check verifies ciphertext extraction/FEC consistency. It does not itself perform the complete decrypt/deserialize sequence. The live round trips in this review additionally exercised real decryption.

### Backend extraction

1. Validate/decode the supplied image.
2. Read the sequential bootstrap header and parse version, KDF, strategy, salt, nonce, length, and FEC.
3. Derive keys from the password.
4. Extract ciphertext using the declared strategy.
5. Decode FEC when enabled.
6. Authenticate/decrypt, using header AAD for versions 2/3 and the legacy path for version 1.
7. Deserialize the plaintext and return text or Base64 file bytes.
8. Attempt to persist extraction metadata.

The general extract controller tries dual-partition extraction when normal parsing throws `PayloadCorruptedException`. A failed normal attempt can leave a failed history row before the successful fallback.

Sources: [controller](../../backend/src/main/java/com/veil/controller/SteganographyController.java), [service](../../backend/src/main/java/com/veil/service/SteganographyService.java), [decoder](../../backend/src/main/java/com/veil/steganography/LsbDecoder.java).

## 8. Cryptography and payload formats

### Actual backend defaults

| Parameter | Behavior |
| --- | --- |
| Cipher | AES/GCM/NoPadding, 256-bit key |
| Authentication tag | 128 bits / 16 bytes |
| Nonce | 12 random bytes per encryption |
| Salt | 16 random bytes per operation |
| Default KDF | Argon2id v1.3, 19,456 KiB memory, 2 iterations, 1 lane |
| Alternative/legacy KDF | PBKDF2-HMAC-SHA-256, configurable default 100,000 iterations |
| Embedding-key derivation | HKDF-HMAC-SHA-256; context `VEIL-EMBEDDING-KEY-V1` |
| Envelope/plaintext version | 3 / 1 |
| Default FEC | Balanced Reed-Solomon |

Argon2 cost parameters are hard-coded defaults in its implementation. The header stores a KDF identifier, not a complete cost-parameter set. PBKDF2 extraction uses the configured iteration count. Changing these costs without a versioned compatibility plan can break existing carriers.

Several crypto lengths in the main service come from constants even though related configuration/reporting fields exist. Check the execution path rather than trusting a label alone.

### Inner plaintext record

All lengths use big-endian representation:

```text
version (1 byte)
payload type (1 byte)
filename byte length (2 bytes)
UTF-8 filename (variable)
content byte length (4 bytes)
content (variable)
```

Fixed overhead is eight bytes. Text uses an empty filename. File payloads include a sanitized filename inside the encrypted record.

### Backend version 3 public header

Normal salt/nonce sizes produce a 44-byte header:

| Offset | Field | Bytes |
| --- | --- | --- |
| 0 | ASCII `VEIL` magic | 4 |
| 4 | Envelope version | 1 |
| 5 | Strategy | 1 |
| 6 | FEC mode | 1 |
| 7 | Payload type | 1 |
| 8 | KDF identifier | 1 |
| 9 | Cipher identifier | 1 |
| 10 | Salt length | 1 |
| 11 | Salt | 16 |
| 27 | Nonce length | 1 |
| 28 | Nonce | 12 |
| 40 | Encoded ciphertext length | 4 |
| 44 | Ciphertext/tag, optionally in FEC framing | Variable |

The header is authenticated but unencrypted. An observer familiar with VEIL can read its standard signature and envelope metadata without the password. The password protects contents and keyed placement, not the existence of this public framing.

Backend legacy versions 1/2 have normal headers of 42/43 bytes. The separate offline frontend engine labels its different 37-byte format “version 2”; it is not compatible with backend version 2.

Sources: [constants](../../backend/src/main/java/com/veil/crypto/CryptoConstants.java), [Argon2id](../../backend/src/main/java/com/veil/crypto/Argon2idKeyDeriver.java), [encryption service](../../backend/src/main/java/com/veil/service/EncryptionService.java), [payload codec](../../backend/src/main/java/com/veil/payload/PayloadCodec.java).

## 9. Embedding methods and capacity

### Sequential LSB — code 1

Traverses pixels in raster order and stores bits in R, G, B channel LSBs; alpha is excluded. Each modified channel changes by at most one:

```text
new value = (old value AND 254) OR payload bit
```

The simple predictable layout is generally faster than scatter but concentrates embedding near the start of the image.

### Keyed scatter LSB — code 2

Keeps the public header sequential, then scatters ciphertext bits over remaining channels using a password-derived deterministic permutation.

`PermutationGenerator` uses a six-round Feistel construction with cycle walking. HMAC-SHA-256 derives round keys; the round function uses integer mixing. This avoids allocating a complete shuffled coordinate array. It is a custom placement method, not a separate standard encryption primitive or proof of undetectability. AES-GCM supplies confidentiality.

### DCT frequency embedding — code 3

Uses 8×8 blocks, luminance/chroma conversion, and four selected mid-frequency luminance coefficients with quantization step `14.0`. It reconstructs pixels and re-embeds the header into spatial LSBs.

```text
DCT payload coefficient capacity =
  floor(floor(width / 8) × floor(height / 8) × 4 / 8) bytes
```

For 512×512, this is 2,048 raw payload bytes, compared with 98,304 raw bytes for RGB LSB. The generic capacity endpoint does not accept a strategy and reports the RGB figure.

DCT has a passing small-image round-trip test. It still accepts PNG/BMP and produces PNG, and the bootstrap header remains spatial. This is not a JPEG-stream embedding engine, and resilience to recompression, crop, or resize has not been established.

### Exact spatial size accounting

Compressed PNG file size is not its embedding capacity:

```text
raw RGB LSB capacity = floor(width × height × 3 / 8)
P = original content bytes
F = UTF-8 filename bytes
M = P + F + 8-byte plaintext header + 16-byte GCM tag
```

For version 3:

```text
No FEC:   total = 44 + M = P + F + 68
Balanced: total = 44 + 6 + M + 18 × ceil(M / 239)
High:     total = 44 + 6 + M + 34 × ceil(M / 223)
```

These formulas describe non-empty normal payloads and current codec framing. The complete result must fit the actual strategy capacity.

Current preflight uses a no-FEC estimate, while normal encoding defaults to balanced FEC. The FEC-aware calculator estimates block count from content bytes rather than the complete encrypted record. It can understate requirements near capacity/block boundaries. Comments referring to 66 bytes of base overhead are stale: version 3 without a filename or FEC has 68 bytes.

Sources: [strategies](../../backend/src/main/java/com/veil/steganography), [DCT](../../backend/src/main/java/com/veil/steganography/dct/DctSteganographyStrategy.java), [capacity calculator](../../backend/src/main/java/com/veil/image/CapacityCalculator.java).

## 10. Advanced features

### Reed-Solomon forward error correction

The pure-Java codec operates over GF(256), with systematic encoding, syndrome calculations, Berlekamp–Massey, Chien search, and error correction.

| Mode | Code | Full block | Nominal correction |
| --- | --- | --- | --- |
| None | 0 | No parity | None |
| Balanced | 1 | 239 data + 16 parity bytes | Up to 8 erroneous bytes per codeword |
| High | 2 | 223 data + 32 parity bytes | Up to 16 erroneous bytes per codeword |

It protects the encoded ciphertext region, not the public bootstrap, all framing, or coordinate mapping. JPEG conversion can change too many bits; cropping changes geometry. Parity does not make those transformations generally recoverable. After correction, GCM must still authenticate successfully.

### Primary/decoy payloads

`DualPayloadService` independently encrypts primary and decoy text with different passwords/salts. It uses even channel indices for one payload and odd indices for the other. These are partitions of the same LSB plane, not two separate bit planes. Each gets roughly half the carrier capacity.

Encoding verifies both messages. This demonstrates independent password-controlled disclosure, but structured public framing does not establish that a second payload's existence cannot be inferred. The current main Studio does not expose the older dual-mode controls.

### Shamir K-of-N sharing

For every secret byte, a random polynomial of degree K−1 over GF(256) uses that byte as its constant term. Shares evaluate it at distinct nonzero points; reconstruction uses Lagrange interpolation.

The implementation requires `2 ≤ K ≤ N ≤ 255`. A share is approximately the full secret's length plus a 43-byte share header, then normal encryption/FEC/image framing. It provides threshold redundancy, rather than splitting a large file into N smaller chunks.

Share framing includes `VSSS`, K, N, index, data length, and the original secret's SHA-256 checksum. Each share is embedded as an encrypted file in a separate image with fresh per-image salt/nonce and the same user password. The HTTP split endpoint accepts text, while the internal service accepts bytes. The overall multipart request limit applies to all carriers together.

The polynomial share values have threshold hiding, but a decrypted share also reveals the original secret's hash. Someone with fewer than K decrypted shares can test low-entropy secret guesses against that hash. Therefore a “zero information below K” claim is too broad for the complete implemented share envelope.

### Ed25519 provenance

The service hashes **uploaded file bytes**, then signs a canonical statement containing a format marker, SHA-256 hash, timestamp, and attribution. It does not decode and canonicalize the image raster, despite “raster” wording in comments/UI. Different PNG encoding or metadata can invalidate a signature even when pixels appear identical.

Keys are Base64-encoded X.509 public keys and PKCS#8 private keys. Generation/signing occur on the backend. Verification proves a relationship to the supplied public key; it does not establish a human identity, camera origin, or absence of synthetic content.

`expectedSha256` and `actualSha256` in the verification response both currently use the input file's computed hash. Signature verification still occurs, but those fields do not compare against a separately supplied expected hash.

### Experimental steganalysis

Builds RGB histograms and evaluates pairs `(2k, 2k+1)`, reporting chi-square, p-values, approximate modification rate, and interpretation. A class comment mentions Sample Pair Analysis, but no separate SPA algorithm was found in this service.

The anomaly condition requires both a low upper-tail p-value and a low chi-square relative to degrees of freedom. This warrants mathematical review because low chi-square generally gives high upper-tail probability. Existing tests check numerical ranges and gamma-function examples, not accuracy on a labeled dataset. Treat the detector as experimental, not a clean-image certificate.

Sources: [FEC](../../backend/src/main/java/com/veil/fec/ReedSolomonCodec.java), [dual service](../../backend/src/main/java/com/veil/deniability/DualPayloadService.java), [sharing](../../backend/src/main/java/com/veil/sharing), [provenance](../../backend/src/main/java/com/veil/provenance/ProvenanceService.java), [steganalysis](../../backend/src/main/java/com/veil/service/SteganalysisService.java).

## 11. Frontend implementation

`App.tsx` owns the active view, Studio mode/stage, and command palette. It uses `pushState` plus a `popstate` listener. Shared providers supply theme/toast state; `ErrorBoundary` handles render errors.

Root navigation opens the overview. Known initial paths include `/studio`, `/compare`, `/analyzer`, `/inspector`, `/bitplane`, `/sharding`, `/provenance`, `/security`, `/history`, `/learn`, `/faq`, and `/settings`.

Extract navigation sets Studio mode in memory while using `/studio` as its URL. A direct `/extract` initial load is not mapped equivalently, although the backend forwards it to the SPA. Reloading `/studio` also does not preserve extraction mode.

React state holds image files, previews, passwords, payloads, and results. Theme is stored as `veil_theme` in localStorage; settings also store reduced-motion preference. No Redux/Zustand or browser-side session database is used.

`services/api.ts` centralizes Fetch requests. `VITE_API_BASE_URL` overrides the default `/api/v1`. Binary encodes become Blob URLs; extraction uses JSON and Base64 file bytes. Backend FEC fields are missing from some TypeScript contracts, so compile-time success does not guarantee server/client schema alignment.

`StudioWorkspace` combines substantial visual markup, workflow state, validation, and execution. Separating execution hooks from presentation would make behavior easier to test and extend. Animation timers should not be mistaken for measured backend stage completion.

Sources: [App](../../frontend/src/app/App.tsx), [Studio](../../frontend/src/features/studio/StudioWorkspace.tsx), [contracts](../../frontend/src/types/index.ts), [theme provider](../../frontend/src/app/providers/ThemeProvider.tsx).

## 12. Database and data lifecycle

SQLite stores metadata, not image/payload blobs. Schema setup executes `schema.sql` on startup and records initial schema version 1.

| Table | Purpose |
| --- | --- |
| `schema_version` | Version, description, application timestamp. |
| `operation_history` | Completed operation metadata and failure categories. |

History fields are ID, operation type, payload type, input/output filenames, created/completed times, status, image dimensions, payload/encrypted byte counts, estimated capacity, format version, and failure category. Indexes cover created time, status, and operation type.

The repository uses parameterized SQL through JdbcTemplate. `IN_PROGRESS` exists as an enum, but normal services primarily insert success/failure rows; there is no persistent background-job engine.

The datasource is `jdbc:sqlite:${SQLITE_DB_PATH:veil.db}`. A relative path uses the process working directory. WAL, a five-second busy timeout, and `synchronous=NORMAL` are configured, with a five-connection pool. There is no retention scheduler or user ownership column.

History writes are best-effort: `HistoryService` catches persistence errors. An encode may succeed and return an ID even if the row was not saved. Utility endpoints do not all record history; comparison, analysis, and provenance are not uniformly represented.

The schema has no password, key, secret-message, or image-content columns. Live checks found neither the test password nor test message in returned history. Filenames, sizes, timestamps, and failures are still retained and may reveal activity.

This does not prove zero retention everywhere. The backend handles plaintext/passwords in memory; multipart temporary files, diagnostics, backups, and memory dumps are separate boundaries. The configuration does not establish a strict no-disk guarantee. Temporary character arrays and some key buffers are wiped, but request Strings, React state, plaintext arrays, and all runtime copies are not comprehensively erased.

Sources: [schema](../../backend/src/main/resources/schema.sql), [database configuration](../../backend/src/main/java/com/veil/config/DatabaseConfig.java), [repository](../../backend/src/main/java/com/veil/repository/OperationHistoryRepository.java), [history service](../../backend/src/main/java/com/veil/service/HistoryService.java).

## 13. REST API

Routes are relative to `/api/v1`. Uploads use `multipart/form-data`. There is no application authentication requirement.

| Method | Route | Main inputs / result |
| --- | --- | --- |
| GET | `/health` | Availability, version, runtime environment. |
| GET | `/security/info` | Parameters/disclosures; some labels are stale. |
| POST | `/images/analyze` | `image`, optional `samplePayloadBytes`; preflight/capacity JSON. |
| POST | `/images/inspect` | `image`; properties JSON. |
| POST | `/steganography/encode/text` | `image`, `message`, `password`; JSON/base64 PNG. |
| POST | `/steganography/encode/text/binary` | Same; raw PNG with metadata headers. |
| POST | `/steganography/encode/file` | `image`, `payloadFile`, `password`; JSON/base64 PNG. |
| POST | `/steganography/encode/file/binary` | Same; raw PNG with metadata headers. |
| POST | `/steganography/extract` | `image`, `password`; text or Base64 file. |
| POST | `/steganography/encode/dual` | `image`, primary/decoy messages/passwords, optional `fecMode`. |
| POST | `/steganography/extract/dual` | `image`, `password`; explicit dual extraction. |
| POST | `/steganography/sharding/split` | Repeated `images`, `message`, `threshold`, `password`. |
| POST | `/steganography/sharding/combine` | Repeated `images`, `password`. |
| POST | `/steganography/compare` | `original`, `encoded`; diff metrics/mask. |
| POST | `/steganalysis/analyze` | `image`; statistical report. |
| GET | `/provenance/keypair` | New public/private key material. |
| POST | `/provenance/sign` | `image`, `privateKey`, `publicKey`, optional `attribution`. |
| POST | `/provenance/verify` | `image`, `publicKey`, `signature`, `timestamp`, optional `attribution`. |
| GET | `/history` | Optional `type`, `status`, `search`, `limit`, `offset`. |
| GET | `/history/{id}` | Single record or 404. |
| DELETE | `/history` | Deletes all metadata rows for this backend. |
| DELETE | `/history/{id}` | Deletes one row. |

Normal encode endpoints accept `strategyCode` (default 2), `kdfId` (default 2), and `fecMode` (default 1). Sharding accepts strategy/FEC settings and uses Argon2id internally. Frontend wrappers expose fewer options; the binary-file wrapper sends no selected strategy/FEC.

Binary output includes Content-Disposition and `X-Veil-*` headers for operation ID, dimensions, byte counts, capacity, utilization, PSNR/MSE, algorithms, and FEC. It is a completed byte-array response, not incremental memory-bounded streaming.

Separate-origin clients cannot currently read all those headers because CORS does not expose them. The PNG may arrive while browser metadata falls back to defaults. Same-origin hosting and the Vite proxy avoid that restriction.

Known application errors generally return HTTP 400 with status, errorCode, message, timestamp, and optional details. Oversized uploads use 413; unhandled errors use 500. Some malformed primitive request fields lack dedicated validation handlers.

```text
Swagger UI: http://127.0.0.1:8080/api/v1/swagger-ui.html
OpenAPI:    http://127.0.0.1:8080/api/v1/api-docs
```

Health is basic availability, not a complete database-write or encode/decode probe.

Sources: [controllers](../../backend/src/main/java/com/veil/controller), [error handling](../../backend/src/main/java/com/veil/exception/GlobalExceptionHandler.java), [CORS](../../backend/src/main/java/com/veil/config/WebMvcConfig.java).

## 14. Running locally

### Prerequisites

- JDK 21, matching the declared target and Docker build. This review ran successfully on JDK 22.0.2.
- Maven 3.9.x; local wrapper/Docker reference 3.9.6.
- Node/npm; Docker uses Node 20, review used Node 22.23.5/npm 10.9.9.
- Browser, initial network access for dependencies, and writable SQLite storage.

```bash
java -version
javac -version
mvn -version
node -v
npm -v
```

No external database server, API key, or environment file is needed for the default proxy workflow.

### Maven wrapper caveat

The wrapper scripts are tracked, but `backend/.mvn/` is ignored and the required `maven-wrapper.properties` is not tracked in this revision. It exists in this local workspace, so `./mvnw` worked here. A fresh clone may fail before Maven starts.

Use an installed `mvn` for a fresh clone. Where the complete wrapper configuration exists, replace `mvn` with `./mvnw`. Committing the required wrapper files is a recommended repository correction.

### Install frontend dependencies

From the repository root:

```bash
cd frontend
npm ci
```

This uses the committed lockfile. Installation itself was not rerun during the review; existing dependencies were used for tests/build.

### Terminal 1: backend

From the repository root:

```bash
cd backend
PORT=8080 SERVER_ADDRESS=127.0.0.1 mvn spring-boot:run
```

With a complete local wrapper, the verified equivalent is:

```bash
PORT=8080 SERVER_ADDRESS=127.0.0.1 ./mvnw spring-boot:run
```

Wait for startup on port 8080. The overrides align Vite and bind local development to loopback. Optional database override:

```bash
PORT=8080 SERVER_ADDRESS=127.0.0.1 SQLITE_DB_PATH=/absolute/path/to/veil.db mvn spring-boot:run
```

Use a writable location, preferably with an existing parent directory.

### Terminal 2: frontend

From the repository root:

```bash
cd frontend
npm run dev
```

Open `http://127.0.0.1:5173`. Its `/api` calls proxy to the backend on 8080.

PowerShell backend alternative:

```powershell
cd backend
$env:PORT = "8080"
$env:SERVER_ADDRESS = "127.0.0.1"
mvn spring-boot:run
```

The Bash helpers require a compatible shell; manual commands can be used independently on Windows.

### Verify both services

```bash
curl -fsS http://127.0.0.1:8080/api/v1/health
curl -fsS http://127.0.0.1:5173/api/v1/health
```

Both should return `"status":"UP"`. The second also verifies the Vite proxy. Then perform a small PNG encode/extract in Studio.

### One-command helper

After frontend installation and with a complete Maven wrapper:

```bash
PORT=8080 SERVER_ADDRESS=127.0.0.1 bash scripts/dev.sh
```

The current script needs these overrides. Its cleanup uses `kill 0`, targeting the process group; two separate terminals provide easier control and troubleshooting. Stop manually started servers with Ctrl+C.

### API demonstration

From the repository root with the backend running:

```bash
curl -fS \
  -F 'image=@frontend/tests/fixtures/test_carrier.png' \
  -F 'message=Hello from VEIL' \
  -F 'password=LocalDemoPassphrase2026!' \
  http://127.0.0.1:8080/api/v1/steganography/encode/text/binary \
  -o /tmp/veil-demo.png

curl -fS \
  -F 'image=@/tmp/veil-demo.png' \
  -F 'password=LocalDemoPassphrase2026!' \
  http://127.0.0.1:8080/api/v1/steganography/extract
```

This password is for a disposable demonstration. Use the interface for real secrets to avoid placing them in shell history.

## 15. Configuration

| Setting | Default | Meaning / caveat |
| --- | --- | --- |
| `PORT` | `10000` | Set 8080 for current Vite development proxy. |
| `SERVER_ADDRESS` | `0.0.0.0` | Set loopback for local-only access. |
| `SQLITE_DB_PATH` | `veil.db` | Relative to process working directory unless absolute. |
| `VITE_API_BASE_URL` | `/api/v1` | Complete API prefix, including `/api/v1`. |
| Multipart max file | `25MB` | Individual file limit. |
| Multipart max request | `30MB` | Combined uploads; relevant to sharding. |
| Image width/height limit | 8192 / 8192 | Checked after ImageIO decoding. |
| Configured payload limit | 10,485,760 bytes | 10 MiB preflight policy; not universal service enforcement. |
| Envelope/plaintext version | 3 / 1 | Compatibility-sensitive. |
| Default FEC | 1 | Balanced; controller defaults also hard-code 1. |
| PBKDF2 iterations | 100,000 | Optional/legacy path, not default Argon2id. |
| CORS origins | Localhost origins and `*` | Permits arbitrary origins. |
| Hikari pool | 5 | SQLite connection pool. |

For a deliberately separate API, `frontend/.env.local` can contain:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8080/api/v1
```

Restart Vite after changes. Production Vite variables are embedded at build time and are public, so they must not contain secrets. The Dockerfile does not currently expose an explicit build argument for this value.

Sources: [configuration](../../backend/src/main/resources/application.yml), [properties](../../backend/src/main/java/com/veil/config/VeilProperties.java), [API base](../../frontend/src/services/api.ts).

## 16. Build and deployment

### Separate builds

From `frontend/`:

```bash
npm run build
```

Runs TypeScript checks and Vite, creating `frontend/dist/`.

From `backend/`:

```bash
mvn clean package
PORT=8080 SERVER_ADDRESS=127.0.0.1 java -jar target/veil-backend-1.0.0.jar
```

Packaging runs standard backend tests. With complete wrapper files, `./mvnw` is equivalent.

`scripts/build.sh` builds both artifacts but does not copy frontend output into Spring Boot resources. Its JAR should not be assumed to include the UI. `vite preview` serves frontend output but is not the configured development API proxy.

For a manually combined JAR, copy `frontend/dist/` contents into `backend/src/main/resources/static/` before Maven packaging. The Dockerfile already performs this copy.

### Unified Docker image

Stages are Node 20 Alpine for frontend build, Maven/Temurin 21 for the combined JAR, and Java 21 JRE Alpine for runtime. Runtime uses a non-root `veil` user, `/app/data/veil.db`, port 10000, and a 350 MiB maximum Java heap.

From the repository root:

```bash
docker build -t veil:local .
docker volume create veil-data
docker run --rm --name veil-local \
  -p 127.0.0.1:10000:10000 \
  -v veil-data:/app/data \
  veil:local
```

Open `http://127.0.0.1:10000`. The volume preserves SQLite metadata between runs. Known SPA routes forward to index.html.

These Docker commands are derived from source and were not executed in this review. Container assembly skips tests. Curl is installed, but no Docker HEALTHCHECK instruction is declared.

### Hosting files

`render.yaml` defines one Docker web service, free plan, Oregon region, and SQLite path, but no persistent disk. A path inside a container alone does not establish storage durability across replacement.

`frontend/vercel.json` supplies an SPA fallback but no API proxy. Separate frontend hosting needs a configured API base plus appropriate backend CORS/header exposure. That rewrite alone is not a complete full-stack deployment.

No tracked GitHub Actions test/build workflow was found. The repository provides local helpers rather than a complete CI release pipeline.

Sources: [build helper](../../scripts/build.sh), [Dockerfile](../../Dockerfile), [Render configuration](../../render.yaml), [frontend rewrite](../../frontend/vercel.json), [SPA forwarding](../../backend/src/main/java/com/veil/controller/SpaWebController.java).

## 17. Tests and verification

### Results from this review

| Check | Observed result |
| --- | --- |
| `./mvnw clean test` | **62 passed**, no failures/errors/skips. |
| `npm test` | **17 passed** across three files. |
| `npm run build` | **Passed**, including TypeScript check. |
| `./mvnw package -DskipTests` | **Passed**, executable JAR packaged after clean tests. |
| Live backend startup | **Passed**, explicit 8080/loopback and separate temporary review database. |
| Vite API proxy | **Passed**, health JSON returned through 5173. |
| Default text round trip | **Passed**, Unicode recovered exactly using Argon2id/scatter/FEC. |
| Binary-file round trip | **Passed**, PNG response and exact original file bytes recovered. |
| Wrong password | **Rejected**, HTTP 400 / AUTHENTICATION_FAILED. |
| JPEG carrier input | **Rejected**, HTTP 400. |
| Provenance HTTP flow | **Passed**, key generation, signing, verification. |
| History contents | Test password/message absent from returned records. |
| Offline header sequence | **Defect reproduced** using WebCrypto; details in section 20. |
| Two Playwright cases in e2e.spec.ts | **Blocked before execution**: expected Chromium executable missing. |
| Fresh clone / npm ci | Not rerun; existing local tooling/dependencies used. |
| Docker / public hosting | Not tested. |

The initial non-clean Maven run encountered an obsolete compiled test class and failed class loading. `clean test` rebuilt the current sources and passed 62 tests, establishing the baseline above.

An initial npm run selected an incompatible x86 Node through the machine PATH on Apple Silicon. Prepending the installed arm64 Node directory corrected it; tests/build passed. That was an environment problem, not a project source failure.

Backend tests exercise serialization, cryptography, permutations, LSB/DCT round trips, FEC, image metrics, database operations, concurrency/failure cases, sharing, dual payloads, provenance, and selected HTTP endpoints. Frontend tests mostly cover rendering/component behavior, not the complete active Studio workflow.

Some Playwright selectors refer to older UI text. Visual/choreography specs also use absolute screenshot paths from another environment. Missing Chromium prevented runtime evaluation of those assertions; the current suite should not be described as passing browser acceptance coverage.

### Test commands

From `backend/`:

```bash
mvn clean test
```

From `frontend/`:

```bash
npm test
npm run lint
npm run build
```

`lint` runs `tsc -b`, not a separate ESLint ruleset.

For browser tests, install Chromium and start both services first:

```bash
npx playwright install chromium
npm run test:e2e
```

Browser installation was not performed during this review. Playwright config does not start the application servers.

`scripts/test.sh` runs backend/unit tests, then conditionally browser tests if port 5173 responds. It may skip browsers and still print success, and does not independently verify backend readiness.

`SteganographyBenchmarkRunner` is outside Surefire's default `*Test` naming pattern and is not part of the 62-test run. To run it explicitly from `backend/`:

```bash
mvn -Dtest=SteganographyBenchmarkRunner test
```

It overwrites the stored benchmark CSV; review that change before committing.

Sources: [backend tests](../../backend/src/test/java/com/veil), [unit tests](../../frontend/src/tests), [browser tests](../../frontend/tests), [test helper](../../scripts/test.sh), [Playwright config](../../frontend/playwright.config.ts).

## 18. Performance and resource behavior

The committed benchmark CSV contains 20 measurements, all marked verified. They were inspected, not rerun. Examples in the current CSV are 384 ms sequential / 421 ms scatter encoding for 100 KiB in 1024×1024, and 4,909 ms sequential / 14,108 ms scatter encoding for 5 MiB in 4096×4096.

The benchmark prose quotes different timings/PSNR values from the current CSV. Use the CSV as the recorded dataset and rerun for a new claim. The runner uses synthetic carriers, warmup, and one measured run per configuration, rather than repeated trials over a broad photographic corpus. These data do not establish guaranteed deployment latency or absence of memory leaks.

An 8192×8192 four-byte raster alone is about 256 MiB. Encoding may overlap the carrier, encoded copy, reopened PNG, diff data, compression buffers, payload/FEC buffers, and crypto material. The Docker heap is capped at 350 MiB. Maximum configured dimensions therefore cannot be assumed safe, particularly with concurrent requests.

Dimensions are validated after decoding. A semaphore for large rasters exists, but no callers of `acquireRasterSlot` or `releaseRasterSlot` were found; it does not currently bound complete request concurrency.

Scatter's coordinate permutation uses constant auxiliary coordinate memory. The whole operation is not constant-memory because rasters and payloads scale with input size. DCT also allocates a coefficient-slot array.

Binary output avoids Base64's roughly one-third encoding expansion, but still buffers bytes in backend/browser. Advanced JSON responses can duplicate representations: sharding results include both PNG bytes and a Base64 image field.

The verified frontend bundle was approximately 517.56 kB JavaScript and 87.97 kB CSS before gzip. Vite warned about the JavaScript chunk exceeding 500 kB. Lazy-loading advanced workspaces would reduce initial loading cost.

Sources: [CSV](../performance/results.csv), [benchmark prose](../performance/benchmark-report.md), [runner](../../backend/src/test/java/com/veil/benchmark/SteganographyBenchmarkRunner.java), [image service](../../backend/src/main/java/com/veil/image/ImageProcessingService.java).

## 19. Security and trust boundaries

Active Studio operations send images, plaintext/files, and passwords to the backend. A backend on the same trusted computer keeps that processing local to the computer. A remote backend brings the hosting environment into the trust boundary.

The normal application is therefore not end-to-end encryption against its server operator and is not a zero-knowledge server design. Hosted HTTPS protects transport but the backend still receives the inputs.

| Property | Supported behavior and limit |
| --- | --- |
| Confidentiality | AES-GCM with password-derived keys; depends on password strength and trusted endpoints/host. |
| Integrity | GCM tag plus header AAD for v2/v3; unrepaired corruption is rejected. |
| Visual concealment | Small LSB changes; public framing/statistical artifacts can reveal embedding. |
| Error repair | Bounded correction in FEC blocks; not general crop/recompression recovery. |
| Metadata minimization | No content/password columns, but filenames/times/sizes/failures persist. |
| Access control | No accounts/tenant isolation; clients share history and global deletion capability. |
| Network defaults | Backend listens on all interfaces and CORS includes wildcard. |
| Provenance | Verifies relation to supplied key/file bytes; private key is handled by backend. |
| Memory cleanup | Some temporary buffers wiped; not comprehensive elimination of runtime copies. |

For local use, section 14 explicitly binds to loopback. A public shared service needs a defined access model, resource controls, appropriate origins, and explicit private-key handling decisions. This source-based review and functional verification are not a complete cryptographic audit or penetration test.

## 20. Findings and priorities

Application behavior was not changed as part of writing this report.

| Priority | Finding | Follow-up |
| --- | --- | --- |
| High | Backend port/address defaults disagree with local workflow. | Add explicit development/production profiles and verify helper commands. |
| High | Required Maven wrapper properties are untracked/ignored. | Commit complete wrapper configuration. |
| High | Local-only/PBKDF2/sequential labels disagree with actual backend processing and defaults. | Generate disclosures from actual configuration and state server trust clearly. |
| High | Offline engine mutates AAD after encryption. | Finalize header first, version/unify framing, and add real offline round-trip coverage. |
| High | Large-image throttle is unused; decode happens before dimension validation. | Enforce pixel/memory budgets and bound complete-operation concurrency. |
| High | No authentication/isolation, wildcard CORS, shared history deletion. | Define exposure/access boundaries before shared public operation. |
| Medium | Preflight ignores selected strategy/FEC and some filename/framing costs. | Centralize exact serialized/FEC sizing with actual strategy capacity. |
| Medium | 10 MiB policy is not enforced in all normal encode-service paths. | Add common service-level limits. |
| Medium | Older dual/offline/strategy screens are unreachable from current App. | Consolidate feature surface and associated tests. |
| Medium | Binary-file wrapper/options and frontend response types lag backend. | Align contracts, ideally using OpenAPI-generated types. |
| Medium | Cross-origin binary response metadata is not exposed. | Configure required exposed headers for trusted origins. |
| Medium | Local build helper does not bundle UI; hosting descriptor lacks persistent disk. | Verify complete packaging and durability. |
| Medium | Statistical decision rule/SPA claims lack validation. | Review math and test labeled clean/stego datasets. |
| Medium | Provenance file-byte semantics are labeled raster; hash fields duplicate input. | Correct semantics and response contracts. |
| Medium | Decrypted Shamir envelope includes secret checksum below threshold. | Document leakage or redesign for intended secrecy model. |
| Medium | Browser tests need current selectors, portable paths, browser setup; CI absent. | Add reproducible tests for active workflows. |
| Lower | Direct extract route/mode differs from navigation. | Share route parsing and mode persistence. |
| Lower | Large eager bundle and Studio component. | Split features and isolate execution hooks. |

### Confirmed offline defect

`offlineEncodeText` creates a 37-byte header with a zero ciphertext-length field and passes it to AES-GCM as AAD. After encryption it writes the real ciphertext length into that header. Extraction uses the stored nonzero header as AAD. GCM requires identical AAD bytes.

A Node WebCrypto reproduction of this exact order failed with the modified header and succeeded with the original header. This confirms the cryptographic cause; the complete browser/Canvas flow was not tested. The offline engine also uses a different header and omits the backend plaintext record, so backend compatibility is separately absent.

Source: [offlineStegoEngine.ts](../../frontend/src/utils/offlineStegoEngine.ts).

### Documentation drift

`known-limitations.md` lists DCT, Argon2id, steganalysis, and Reed-Solomon as future work although implementations exist. The Reed-Solomon research document directs that spatial FEC not be implemented, while current code implements/defaults to it. Security/status responses retain older algorithm labels. The earlier report also overstated zero-knowledge processing, forensic resistance, and active memory throttling.

Those documents should be reconciled with code. This report distinguishes implementation, UI availability, and verified behavior rather than treating historical plans as the current system.

## 21. Troubleshooting

| Symptom | Likely cause / action |
| --- | --- |
| UI opens but preflight/API calls fail | Backend may be on 10000. Start with PORT=8080 or deliberately update proxy. |
| mvnw cannot read properties | Fresh clone lacks ignored .mvn files; use installed Maven and restore wrapper. |
| Java release 21 unsupported | Maven uses an older JDK; check mvn -version, JAVA_HOME, javac. |
| macOS: env: node: Bad CPU type | Wrong-architecture Node selected by child PATH; prepend correct Node directory. |
| Playwright Chromium missing | Install expected Chromium, start servers, rerun. |
| Unsupported image | Use actual PNG/BMP bytes; renaming JPEG is insufficient. |
| Preflight says fit, encode rejects | Exact strategy/FEC requirement exceeds estimate; use larger carrier/smaller payload. |
| Authentication fails | Check password and exact PNG preservation; corruption can produce same error. |
| Offline fails with correct password | Known AAD defect and separate incompatible framing. |
| SQLite cannot open/init | Check writable path and parent directory. |
| Successful encode lacks history | Inspect logged SQLite errors; writes are best-effort. |
| History lost after container replacement | Mount persistent storage for SQLite. |
| Standalone JAR has no UI | Build helper does not copy frontend assets; use unified packaging. |
| Cross-origin PNG works but metrics are defaults | CORS hides custom metadata headers. |
| Provenance fails after visually identical rewrite | Signatures cover file bytes, including metadata/encoding. |
| Large-image memory failure | Lower dimensions/concurrency; maximum raster workload is not safe by configuration alone. |

## 22. Development workflow and source guide

Use the two-terminal local setup, then keep UI work in feature folders and application behavior in services. For payload changes, update codec/versioning, crypto/AAD, exact capacity/FEC sizing, extraction compatibility, DTOs/types/wrappers, active controls, and behavioral tests together.

A useful release check is a clean backend suite, frontend tests/type check/build, browser tests against both running services, and an encode/download/upload/extract round trip. Verify the actual release container and metadata persistence separately.

High-value additional coverage would target FEC/capacity boundaries, malformed headers, KDF configuration compatibility, transparent-image normalization, and detection accuracy against labeled datasets. Those address current risks more directly than more rendering-only assertions.

| Question | Source |
| --- | --- |
| What screens are reachable? | [App.tsx](../../frontend/src/app/App.tsx) |
| How does the current workflow execute? | [StudioWorkspace](../../frontend/src/features/studio/StudioWorkspace.tsx) |
| What does the browser send? | [api.ts](../../frontend/src/services/api.ts) |
| Which endpoints exist? | [controllers](../../backend/src/main/java/com/veil/controller) |
| How does encoding work? | [SteganographyService](../../backend/src/main/java/com/veil/service/SteganographyService.java) |
| How are keys derived? | [EncryptionService](../../backend/src/main/java/com/veil/service/EncryptionService.java) and [crypto](../../backend/src/main/java/com/veil/crypto) |
| What bytes are embedded? | [PayloadCodec](../../backend/src/main/java/com/veil/payload/PayloadCodec.java) |
| How are positions chosen? | [steganography package](../../backend/src/main/java/com/veil/steganography) |
| What persists? | [schema.sql](../../backend/src/main/resources/schema.sql) and [repository](../../backend/src/main/java/com/veil/repository/OperationHistoryRepository.java) |
| What are the defaults? | [application.yml](../../backend/src/main/resources/application.yml), plus controller/service constants |
| How is combined hosting built? | [Dockerfile](../../Dockerfile) |
| Where is historical design context? | [architecture](../architecture.md), [API contract](../api-contract.md), [cryptography](../cryptography.md), [payload format](../payload-format.md), [threat model](../threat-model.md) |

## 23. Glossary

| Term | Meaning |
| --- | --- |
| Carrier | Image used to hold hidden bytes. |
| Payload | Original text/file being hidden. |
| Stego image | Output image carrying the encrypted envelope. |
| LSB | Lowest-value bit in a color channel. |
| AAD | Unencrypted metadata authenticated by AES-GCM. |
| KDF | Converts password and salt into key material. |
| Salt | Random per-operation input to password derivation. |
| Nonce | Per-encryption value used by GCM. |
| FEC | Redundancy for bounded encoded-data repair. |
| DCT | Represents image blocks using frequency coefficients. |
| MSE/PSNR | Measures of pixel distortion/image fidelity. |
| K-of-N | Any K distinct compatible shares reconstruct a secret distributed into N shares. |
| Manifest | Signature metadata associated with a file and signing key. |

**Assessment:** VEIL demonstrates a working local password-protected PNG embedding/recovery pipeline with advanced supporting modules. Reproducible setup, accurate processing/security disclosures, resource enforcement, exact preflight sizing, and frontend consolidation are the most useful next engineering work.
