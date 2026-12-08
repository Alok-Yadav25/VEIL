# Current limitations

- Lossless PNG/BMP carriers only; output PNG. Preserve the output pixels. JPEG conversion, resizing, cropping and messaging-app recompression can prevent recovery.
- FEC corrects a bounded number of bytes in each ciphertext block. It does not protect the public bootstrap or restore geometric alignment.
- Standard mode trusts the backend with plaintext and passwords. Browser mode is text-only, sequential/PBKDF2/no-FEC, and requires an opaque carrier to avoid Canvas transparency loss.
- DCT is experimental PNG processing; it is not a proven JPEG-recompression-resistant engine. Its capacity is much smaller than spatial LSB.
- Public framing and statistical artifacts can reveal hidden data. Independent decoy payloads are not a forensic deniability guarantee. The pairs-of-values detector is experimental and can produce false positives/negatives.
- New sharing checksum salts are hidden until threshold reconstruction; legacy VSSS shares still disclose their original raw-secret hash once decrypted. Up to eight carriers and 16 MiB combined raw share data are accepted per request.
- The default decoded pixel budget is 4,194,304 and only one heavy API request runs at a time. Larger images require deliberate memory provisioning and a configured budget.
- History is isolated by browser session, not a durable account. Browser-session loss or server restart loses access to earlier session history. Backend metadata writes are best-effort.
- A valid provenance signature verifies exact file bytes and a supplied public key, not photographic truth or a person's identity.
- No password recovery, message delivery service, or account authentication is implemented. Public hosting needs access/network controls appropriate to its audience.
- Docker Compose persists SQLite with a volume. The free Render descriptor is ephemeral. No hosting durability or billable plan is enabled automatically.
