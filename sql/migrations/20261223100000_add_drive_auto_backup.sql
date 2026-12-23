-- +goose Up
ALTER TABLE google_drive_connections
    ADD COLUMN auto_backup BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN next_backup_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN failed_attempts INT NOT NULL DEFAULT 0,
    -- What the user was told about automatic backups: 'drive_full' or 'unavailable'.
    ADD COLUMN backup_problem TEXT;

UPDATE google_drive_connections
SET next_backup_at = last_backup_at + interval '7 days'
WHERE last_backup_at IS NOT NULL;

CREATE INDEX idx_google_drive_connections_due ON google_drive_connections (next_backup_at)
    WHERE auto_backup AND NOT needs_reconnect;

-- +goose Down
DROP INDEX IF EXISTS idx_google_drive_connections_due;
ALTER TABLE google_drive_connections
    DROP COLUMN backup_problem,
    DROP COLUMN failed_attempts,
    DROP COLUMN next_backup_at,
    DROP COLUMN auto_backup;
