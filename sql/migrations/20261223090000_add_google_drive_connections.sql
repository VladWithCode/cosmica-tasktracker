-- +goose Up
CREATE TABLE google_drive_connections (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    google_account_id TEXT NOT NULL,
    email TEXT NOT NULL,
    -- Encrypted with DRIVE_TOKEN_KEY. Never store or log the plain token.
    refresh_token BYTEA NOT NULL,
    needs_reconnect BOOLEAN NOT NULL DEFAULT FALSE,
    last_backup_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_google_drive_connections_account ON google_drive_connections (google_account_id);

CREATE TRIGGER set_google_drive_connections_updated_at
    BEFORE UPDATE ON google_drive_connections
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- +goose Down
DROP TABLE IF EXISTS google_drive_connections;
