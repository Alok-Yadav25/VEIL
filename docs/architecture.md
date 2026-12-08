# Architecture

VEIL is a monorepo containing a React SPA and a synchronous Spring MVC backend. In development Vite runs on loopback:5173 and proxies `/api` to loopback:8080. Docker and the unified build embed frontend output in Spring Boot static resources.

Controllers parse multipart requests; application services orchestrate payload framing, password derivation, authenticated encryption, optional Reed-Solomon coding, and image embedding/extraction. The normal encode path reopens the PNG and verifies ciphertext, FEC decoding and authenticated plaintext recovery before returning it. Utility modules provide comparison, bit-plane inspection, provenance and sharing.

Browser-only Studio text mode uses WebCrypto/Canvas and the same v3 sequential/PBKDF2/no-FEC envelope accepted by the backend. It makes no carrier-preflight or payload API request. Other formats require backend mode. Provenance generation/signing/verification in the UI is browser-local; server endpoints remain available for trusted-host API clients.

A filter bounds complete heavy API requests, including multipart handling, to one at a time; excess requests receive 429. Image metadata is inspected before raster allocation, with a default 4,194,304-pixel budget. Work is synchronous; frontend animations do not represent live backend stage events.

SQLite records metadata through JdbcTemplate. Browser requests use a hash of their HttpOnly session ID as ownership scope; read/delete/list/update SQL includes that owner. Non-HTTP local tools use a local scope. This is session isolation, not user authentication. Schema initialization migrates older files without deleting rows.

Feature routes are lazy-loaded. `/extract` persists extraction mode across reload/back/forward; `/studio` is hiding mode. The active Studio exposes placement/FEC, browser processing and independent primary/decoy options. Retired duplicate workspaces were removed.

See [maintenance](maintenance.md) for validation and [threat model](threat-model.md) for limits. The original comprehensive report/PDF is retained as a pre-maintenance baseline.
