# Binary formats

Backend envelope v3 uses big-endian lengths and a finalized public 44-byte header authenticated as GCM AAD:

| Offset | Field | Size |
| --- | --- | --- |
| 0 | VEIL | 4 |
| 4 | Version 3 | 1 |
| 5 | Strategy | 1 |
| 6 | FEC | 1 |
| 7 | Payload type | 1 |
| 8 | KDF | 1 |
| 9 | Cipher | 1 |
| 10 | Salt length 16 | 1 |
| 11 | Salt | 16 |
| 27 | Nonce length 12 | 1 |
| 28 | Nonce | 12 |
| 40 | Encoded body length | 4 |
| 44 | Ciphertext/tag, optionally FEC framed | Variable |

Plaintext: version (1), type (1), filename byte length (2), UTF-8 filename, content byte length (4), content. Fixed plaintext overhead is eight bytes, plus a 16-byte GCM tag. Text uses an empty filename. Header type and inner type must be consistent; lengths and algorithms are validated.

Browser-only text writes exactly v3 sequential strategy 1, no FEC, PBKDF2 KDF 1, AES-GCM cipher 1. It authenticates the complete header with the final ciphertext length already set. It does not write the retired incompatible 37-byte browser format. Backend v1/v2 carriers remain readable by backend extraction.

VSS2 share header: magic (4), K (1), N (1), index (1), data length (4), SHA-256 checksum (32), then polynomial share data. New share data reconstructs a 32-byte hidden random salt followed by the secret; the checksum covers that protected record. Header length stays 43 bytes. Legacy VSSS is recognized separately and reconstructs its original raw secret/checksum format. Mixed versions/groups and invalid parameters are rejected.
