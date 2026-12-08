# Threat model

AES-GCM protects payload contents against an observer who has the encoded image but not a sufficiently strong passphrase. AAD authenticates the public header. Password guessing remains possible offline; choose a strong passphrase. Hidden data may be detected through the public VEIL bootstrap or image statistics.

Standard Studio requests send plaintext, images and passwords to the configured backend. A remote operator can observe those inputs. Use a trusted server and appropriate transport; the standard system is not zero-knowledge against its server. Browser-only text mode performs carrier processing locally and makes no workspace preflight/encode/extract uploads. The served JavaScript/browser environment must still be trusted.

Browser provenance operations keep private keys local and sign exact file bytes. Backend API signing is a separate trusted-server option. Verification depends on independently trusting the provided public key; the service does not establish camera origin, capture location, or whether content is synthetic.

History is scoped to an unguessable HttpOnly browser session, and SQL filters all history access by owner. SameSite=Strict cookies and explicit origins limit cross-site browser access. This is not an account system. Losing a session loses its metadata access, and public compute endpoints still require appropriate deployment access controls.

Uploads are bounded by multipart limits and decoded-pixel metadata checks before raster allocation. A whole-request concurrency filter rejects excess heavy work with 429 rather than queueing large buffers. These bounds reduce resource exhaustion; they are not unlimited public-service availability guarantees.

Metadata includes filenames, timestamps, dimensions and sizes. SQLite has no content/password columns, but servlet temporary files, runtime memory, dumps and host diagnostics are separate boundaries. Some buffers are cleared without promising complete zeroization.

FEC repairs bounded ciphertext errors, then GCM authenticates. It does not guarantee recovery after header damage or crop/resize/recompression. Dual partitions permit independent disclosure but do not hide their structured existence. New Shamir shares hide their checksum salt until threshold reconstruction; legacy shares retain the earlier checksum disclosure.

A recovered file can be authentic to the sender's password and still contain malicious content. VEIL never executes it automatically. There is no password reset or key escrow.
