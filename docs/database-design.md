# Database

SQLite via JdbcTemplate stores operation metadata. Hikari uses a maximum of five connections, WAL mode, a five-second busy timeout and synchronous=NORMAL. The default path is veil.db relative to the process; SQLITE_DB_PATH overrides it.

`schema_version` records applied versions. `operation_history` contains ID, owner_id, operation/payload type, input/output filename, created/completed times, status, dimensions, payload/encrypted size, estimated capacity, format version and failure category. No image, message, password or key column exists.

Schema version 2 adds session ownership and an owner/created-time index. Existing rows are preserved under legacy scope. Browser records use a SHA-256 digest of the current HttpOnly session ID; all repository reads/deletions/updates filter on that owner. A client cannot use an operation ID to access another session's record. CLI/direct non-HTTP calls use local scope. There are no user accounts or ownership-recovery mechanism.

History persistence is best-effort: errors are logged without losing an otherwise successful image operation. Losing the browser session prevents access to its old metadata. The session store is in-memory, so server restart also changes browser history access even if SQLite persists. A durable user-account history system is outside the current design.

Compose mounts a named volume at /app/data. The free Render descriptor has no persistent disk and must be treated as ephemeral. Filesystem backups and deletion policies belong to the operator. Tests use temporary databases and do not alter the working veil.db.
