# Cryptography

Backend default: Argon2id v1.3 with 19,456 KiB memory, two iterations, one lane, deriving a 256-bit AES key. New operations use fresh 16-byte salts and 12-byte nonces. AES-256-GCM appends a 16-byte authentication tag. HKDF-HMAC-SHA-256 derives a separate 32-byte embedding key with context `VEIL-EMBEDDING-KEY-V1`.

Version 3 authenticates the complete finalized 44-byte public header as AAD. The header is not encrypted: its VEIL signature, type, strategy and algorithm metadata are discoverable. The default body uses keyed-scatter RGB LSB placement and balanced Reed-Solomon. Correction occurs before GCM authentication; unauthenticated plaintext is not returned.

V3 PBKDF2 mode uses the protocol's fixed 100,000 PBKDF2-HMAC-SHA-256 iterations. Browser mode emits sequential PBKDF2/no-FEC text in this format and finalizes length before encryption. The legacy configuration iteration setting applies to v1 legacy operations; v2/v3 costs must not be silently changed without a new protocol version. V1/v2 backend carriers remain readable through backend extraction.

New VSS2 Shamir shares threshold-share a 32-byte random hidden salt followed by the secret. Their checksum covers this protected record. A decrypted sub-threshold share therefore does not publish the raw secret's hash for low-entropy guessing. Older VSSS shares retain their original hash behavior and remain readable. Every image share is separately password-encrypted.

Ed25519 provenance signs a canonical statement over the exact uploaded file's SHA-256, timestamp and trimmed attribution. Browser UI key generation and signing use WebCrypto without uploading private keys. Backend signing endpoints are for explicitly trusted-server clients. Public-key trust must be established separately; the signature does not establish camera origin or a verified human identity.

Strong passphrases and a trusted processing host remain necessary. Standard mode sends plaintext and passwords to the backend. Neither Java nor browser memory cleanup is a guarantee that every runtime copy disappears. SQLite contains metadata, not payload/password columns; multipart temporary storage and hosting diagnostics are separate concerns.
