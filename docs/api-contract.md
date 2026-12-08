# API contract

Base: /api/v1. Swagger UI: /api/v1/swagger-ui.html. Generated OpenAPI: /api/v1/api-docs. Uploads use multipart/form-data; text/file binary encode routes return image/png with Content-Disposition and X-Veil-* metadata headers. JSON encodes remain available.

Normal encode fields: image plus message or payloadFile, password, strategyCode (1 sequential / 2 scatter / 3 experimental DCT; default 2), kdfId (1 PBKDF2 / 2 Argon2id; default 2), and fecMode (0 none / 1 balanced / 2 high; default 1).

Image analysis fields: image, samplePayloadBytes, payloadFilename, strategyCode, fecMode. Estimates include the exact selected strategy/envelope/FEC costs. PayloadFilename describes the embedded file, not the carrier.

Routes:

- GET health, security/info.
- POST images/analyze, images/inspect.
- POST steganography/encode/text, steganography/encode/text/binary.
- POST steganography/encode/file, steganography/encode/file/binary.
- POST steganography/extract; image and password. Supports legacy backend envelopes and dual fallback.
- POST steganography/encode/dual and steganography/extract/dual.
- POST steganography/sharding/split (images, message, threshold, password, strategyCode, fecMode) and sharding/combine (images, password).
- POST steganography/compare (original, encoded); pixel differences are not evidence of a particular embedding method.
- POST steganalysis/analyze; experimental PoV statistics.
- GET provenance/keypair; POST provenance/sign and provenance/verify. These server APIs require trusting the host; the browser UI uses local WebCrypto instead.
- GET/DELETE history; GET/DELETE history/{id}. Access is scoped to the current HttpOnly session, including direct ID lookup and deletion. Cross-origin trusted clients must include credentials. Limit is clamped to 1-100 and offset to zero or greater.

Common application/parameter errors return HTTP 400 with errorCode/message; oversized uploads return 413. Concurrent heavy requests beyond the one-request budget return 429 with Retry-After. Unexpected errors return a generic 500. API responses disable caching.

Explicit trusted CORS origins are configured in application.yml. Binary metadata headers are exposed to those origins. Same-origin hosting avoids cross-site session-cookie restrictions. There are no accounts/login; history sessions are not public-service authentication.
