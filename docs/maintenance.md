# Maintenance and cleanup - 8 December 2026

This pass addresses the implementation issues in the baseline analysis and removes files confirmed unused by the current import/reference graph. The baseline report is preserved as historical evidence; current setup and architecture are in the root README and the updated guides.

## Functional and security changes

- Local backend defaults now match Vite: loopback address, port 8080. The development helper manages only its own child process tree. Maven wrapper properties are tracked.
- Standard and browser processing are explicitly distinguished. Server metadata reports the real Argon2id/scatter defaults. Product text no longer claims audited security, universal zero retention, forensic deniability or zero-knowledge server processing.
- Browser-only text uses the backend-compatible 44-byte v3 header, sequential placement, PBKDF2 and no FEC. Header length is finalized before GCM encryption. Saved PNG recovery is verified, and unsupported/transparent carriers and hostile lengths are rejected.
- The current Studio exposes browser processing, actual placement/FEC selections and independent primary/decoy messages. File requests now send selected options. Direct extraction URLs and browser navigation preserve mode.
- Shared capacity logic includes UTF-8 sanitized filenames, plaintext framing, tag, strategy capacity and exact FEC block overhead. Execution validates again before key derivation. Configured payload limits are enforced in normal and dual encoding.
- Image metadata limits are checked before raster allocation. The default pixel budget is 4,194,304. A whole-request semaphore limits heavy API requests to one and returns 429 when busy.
- RGB copies preserve data beneath alpha. Browser embedding requires opaque carriers because Canvas can discard transparent RGB during serialization.
- FEC original lengths/block framing are checked before allocation. Header/body length arithmetic uses long values to avoid integer-overflow allocation bypasses. Normal encode verifies authenticated plaintext as well as recovered ciphertext/FEC.
- History has a migrated owner column and is isolated to the HttpOnly browser session for listing, direct lookup, updates and deletion. Old rows remain preserved under legacy scope. Tests use temporary databases. Dual fallback no longer inserts an intermediate failure row on successful extraction.
- CORS defaults are explicit, permit credentials and expose required binary metadata headers. API responses disable caching. Forwarded headers support same-origin reverse-proxy hosting. Invalid primitive/options requests return 400; missing routes and unsupported methods retain 404/405.
- New VSS2 shares hide a 256-bit checksum salt inside the threshold-shared record, avoiding a published raw-secret hash for guess testing. Legacy VSSS shares remain readable. Request/share-memory bounds are applied. Duplicate byte/base64 representations are omitted from JSON.
- Provenance key generation/signing/verification in the UI uses local WebCrypto. Keys are checked for consistency. Signatures cover file bytes, and expected/actual hash metadata no longer falsely duplicates an assumed expected value. Trusted-server API signing remains available.
- The experimental steganalysis rule now uses the correct upper probability tail for unusually equalized pairs. No unsupported Sample Pair Analysis claim is made. It remains an experimental statistic, not a calibrated classifier.
- Feature workspaces are lazy-loaded. Dead state, unused requests and unused imports were removed. TypeScript now checks unused locals/parameters and build/test configuration.
- Build scripts package the actual frontend into the JAR and run tests. Compose adds a persistent SQLite volume and health check; the image has a health check. The free Render descriptor remains explicitly ephemeral rather than silently enabling a billable disk/plan.
- Browser tests manage dedicated servers/database, use portable output paths and current selectors, and can use local Chrome when downloaded Chromium is unavailable. CI runs tests and unified packaging.

## Dependency updates

The backend now uses Spring Boot 4.2.0, Spring MVC test modules/Jackson 3 imports, springdoc 3.2.1, Bouncy Castle 1.87 and SQLite JDBC 3.54.1.0. Vite 8.4.2, Vitest 5.1.2 and the React plugin were migrated together; Node 22 is configured for development, Docker and CI.

Migration references: [Spring Boot migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide), [springdoc compatibility](https://springdoc.org/v2/), [Vite migration](https://vite.dev/guide/migration), [Vitest migration](https://vitest.dev/guide/migration/). Versions were checked against package registry/Maven Central metadata. The npm audit originally reported eight advisories; the upgraded dependency graph reports zero. This is an npm audit result, not a claim that every possible dependency vulnerability has been independently audited.

## Removed files

Twenty-two unused files were removed (a separate DCT test was moved to match its Java package):

- Three duplicate images under frontend/src/assets; public brand images remain in use.
- Unused TopMetricsStrip, Navbar, Sidebar and SegmentedTabs components.
- Retired Studio components: CapacityGauge, CarrierViewport, CryptoKeyPanel, ExecutionStepper, HotspotShowcase, PayloadEditor and ResultBento.
- Old HideDataWorkspace and ExtractDataWorkspace, after their supported options were consolidated into the active Studio.
- Unused KeyDerivationService; actual derivation continues through EncryptionService.
- Unreferenced security-architecture.png and studio-light.png documentation screenshots.
- Two obsolete browser specs using old selectors and absolute machine paths; current tests replace their useful coverage.
- Unreferenced tsconfig.node.json; configuration files are now checked by the main TypeScript project.

All six README screenshots, public brand assets, favicon formats, photographic sample carriers and the fixture PNG are retained because references/tests use them. The source analysis report is retained. Empty generated output folders/filesystem metadata were removed; no user database or source repository history was deleted.

## Verification

| Check | Result |
| --- | --- |
| Clean backend suite | 70 tests passed |
| Frontend unit suite | 22 tests passed |
| Strict TypeScript checks | Passed, including unused locals/parameters and tool configuration |
| Real-browser suite | 5 tests passed using local Chrome |
| Fresh lockfile installation | npm ci passed |
| npm dependency audit | 0 advisories |
| Unified production build | Passed; frontend assets verified inside the executable JAR |
| JAR runtime smoke | Passed with a 350 MiB heap: health, SPA routes, OpenAPI and forwarded HTTPS origin |
| Production delivery | Gzip verified; hashed assets immutable for one year; HTML revalidates; APIs no-store; all fonts load locally without browser errors |
| Development helper smoke | Both services/proxy worked; shutdown left no owned listening servers |
| Documentation/reference checks | No broken relative Markdown links; required assets retained |
| Whitespace/shell validation | git diff --check and bash -n passed |
| Docker execution | Not run: Docker is not installed in this environment |

Commands:

```bash
bash scripts/test.sh
bash scripts/build.sh
```

The test runner includes clean backend tests, frontend tests, strict TypeScript checks and real browser tests. The browser suite covers PNG download/re-upload recovery, browser/backend interoperability, local provenance, advanced file options, independent decoy extraction, threshold sharing and desktop/mobile workspace rendering.

## Page loading improvements

- Route splitting reduces the initial JavaScript bundle from 517,693 to 296,383 bytes (42.7%) before compression; feature code loads on demand.
- Text assets use server gzip compression. Content-hashed Vite assets (including fonts) use a public, immutable one-year browser cache. HTML and unversioned files revalidate, and API responses retain no-store.
- Three locally hosted WOFF2 Latin font subsets replace the external, render-blocking Google Fonts stylesheet. Other scripts use system fallback fonts. Original SIL Open Font Licenses are included in docs/licenses.
- Landing content appears immediately without the initial opacity animation. The main carrier image has high fetch priority; secondary images load lazily and all three decode asynchronously.

A warm request to the existing public deployment on 8 December returned HTTP 200 in about 0.28 seconds from this machine. This is one network sample, not a guaranteed latency or a before/after benchmark. Render's documented free web services sleep after 15 idle minutes and can take about a minute to wake. Application asset optimization cannot eliminate that infrastructure delay. An always-on compute instance or a separately hosted static frontend is needed to avoid waiting for the backend on first page load. No billable plan change is included.

Reference: [Render free service idle behavior](https://render.com/docs/free#spinning-down-on-idle).

## Operational limits retained deliberately

Session history is not an account/login system and does not survive session loss as a recoverable user history. Standard mode still requires a trusted backend. DCT/steganalysis are experimental. Browser mode remains text-only. No algorithm promises JPEG/crop/resize survival or forensic invisibility. The free Render descriptor remains ephemeral; deployment access controls and durable hosting require an explicit operator configuration. Docker execution is unavailable in this environment, so container configuration is reviewed and the unified JAR is verified separately.
