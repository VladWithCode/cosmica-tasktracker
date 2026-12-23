package db

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

// DriveConnection links an account to a Google Drive. RefreshToken is encrypted.
type DriveConnection struct {
	UserID          string
	GoogleAccountID string
	Email           string
	RefreshToken    []byte
	NeedsReconnect  bool
	LastBackupAt    *time.Time
}

// ErrDriveConnectionNotFound is returned when the account has no linked Drive.
var ErrDriveConnectionNotFound = errors.New("drive connection not found")

const driveConnectionColumns = `user_id::text, google_account_id, email, refresh_token, needs_reconnect, last_backup_at`

func scanDriveConnection(row pgx.Row) (*DriveConnection, error) {
	var connection DriveConnection
	err := row.Scan(
		&connection.UserID,
		&connection.GoogleAccountID,
		&connection.Email,
		&connection.RefreshToken,
		&connection.NeedsReconnect,
		&connection.LastBackupAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrDriveConnectionNotFound
	}
	if err != nil {
		return nil, err
	}
	return &connection, nil
}

func GetDriveConnection(ctx context.Context, userID string) (*DriveConnection, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	return scanDriveConnection(conn.QueryRow(ctx,
		`SELECT `+driveConnectionColumns+` FROM google_drive_connections WHERE user_id = $1`, userID))
}

// SaveDriveConnection links a Drive to the account, replacing the previous one.
// The last backup date is kept only when it is the same Google account.
func SaveDriveConnection(ctx context.Context, connection *DriveConnection) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	_, err = conn.Exec(ctx,
		`INSERT INTO google_drive_connections AS current (user_id, google_account_id, email, refresh_token)
		 VALUES ($1, $2, $3, $4)
		 ON CONFLICT (user_id) DO UPDATE SET
			google_account_id = EXCLUDED.google_account_id,
			email = EXCLUDED.email,
			refresh_token = EXCLUDED.refresh_token,
			needs_reconnect = FALSE,
			last_backup_at = CASE
				WHEN current.google_account_id = EXCLUDED.google_account_id THEN current.last_backup_at
			END`,
		connection.UserID, connection.GoogleAccountID, connection.Email, connection.RefreshToken,
	)
	return err
}

func DeleteDriveConnection(ctx context.Context, userID string) (*DriveConnection, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	return scanDriveConnection(conn.QueryRow(ctx,
		`DELETE FROM google_drive_connections WHERE user_id = $1 RETURNING `+driveConnectionColumns, userID))
}

// IsGoogleAccountLinked reports whether any account still uses this Drive.
func IsGoogleAccountLinked(ctx context.Context, googleAccountID string) (bool, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return false, err
	}
	defer conn.Release()

	var linked bool
	err = conn.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM google_drive_connections WHERE google_account_id = $1)`, googleAccountID,
	).Scan(&linked)
	return linked, err
}

// MarkDriveNeedsReconnect only touches the token that failed, so a connection
// renewed in the meantime stays valid.
func MarkDriveNeedsReconnect(ctx context.Context, connection *DriveConnection) error {
	return execDriveConnection(ctx,
		`UPDATE google_drive_connections SET needs_reconnect = TRUE WHERE user_id = $1 AND refresh_token = $2`,
		connection.UserID, connection.RefreshToken)
}

func SetDriveLastBackup(ctx context.Context, userID string, at time.Time) error {
	return execDriveConnection(ctx,
		`UPDATE google_drive_connections SET last_backup_at = $2 WHERE user_id = $1`, userID, at)
}

func execDriveConnection(ctx context.Context, query string, args ...any) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	_, err = conn.Exec(ctx, query, args...)
	return err
}
