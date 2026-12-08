package com.veil.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import javax.sql.DataSource;
import java.io.File;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;

@Configuration
public class DatabaseConfig {

    private static final Logger log = LoggerFactory.getLogger(DatabaseConfig.class);

    static {
        try {
            String dbPath = System.getenv("SQLITE_DB_PATH");
            if (dbPath != null && !dbPath.isBlank()) {
                File dbFile = new File(dbPath);
                if (dbFile.getParentFile() != null && !dbFile.getParentFile().exists()) {
                    dbFile.getParentFile().mkdirs();
                }
            }
        } catch (Exception ignored) {
        }
    }

    private final DataSource dataSource;

    public DatabaseConfig(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @PostConstruct
    public void initializeDatabase() {
        log.info("Initializing VEIL SQLite database schema...");
        try (Connection conn = dataSource.getConnection()) {
            try (Statement pragmaStmt = conn.createStatement()) {
                pragmaStmt.execute("PRAGMA journal_mode = WAL;");
                pragmaStmt.execute("PRAGMA busy_timeout = 5000;");
                pragmaStmt.execute("PRAGMA synchronous = NORMAL;");
            }
            ResourceDatabasePopulator populator = new ResourceDatabasePopulator(new ClassPathResource("schema.sql"));
            populator.populate(conn);

            // Existing databases retain their rows, but pre-session rows are not exposed to browsers.
            try (Statement stmt = conn.createStatement()) {
                boolean ownerColumn = false;
                try (ResultSet columns = stmt.executeQuery("PRAGMA table_info(operation_history)")) {
                    while (columns.next()) if ("owner_id".equals(columns.getString("name"))) ownerColumn = true;
                }
                if (!ownerColumn) stmt.executeUpdate("ALTER TABLE operation_history ADD COLUMN owner_id TEXT NOT NULL DEFAULT 'legacy'");
                stmt.executeUpdate("CREATE INDEX IF NOT EXISTS idx_history_owner_created ON operation_history(owner_id, created_at DESC)");
                stmt.executeUpdate("INSERT OR IGNORE INTO schema_version VALUES (2, 'Session-scoped history', datetime('now'))");
            }

            // Record schema migration version if not already present
            try (Statement stmt = conn.createStatement()) {
                ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM schema_version WHERE version = 1");
                if (rs.next() && rs.getInt(1) == 0) {
                    stmt.executeUpdate("INSERT INTO schema_version (version, description, applied_at) VALUES (1, 'Initial VEIL schema', datetime('now'))");
                    log.info("Recorded schema migration version 1.");
                }
            }
            log.info("VEIL SQLite database schema initialized successfully.");
        } catch (Exception e) {
            log.error("Failed to initialize SQLite database schema", e);
            throw new RuntimeException("Database initialization failed", e);
        }
    }
}
