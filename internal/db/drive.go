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
	AutoBackup      bool
	NextBackupAt    time.Time
	BackupProblem   *string
}

// ErrDriveConnectionNotFound is returned when the account has no linked Drive.
var ErrDriveConnectionNotFound = errors.New("drive connection not found")

const driveConnectionColumns = `user_id::text, google_account_id, email, refresh_token, needs_reconnect, last_backup_at,
	auto_backup, next_backup_at, backup_problem`

func scanDriveConnection(row pgx.Row) (*DriveConnection, error) {
	var connection DriveConnection
	err := row.Scan(
		&connection.UserID,
		&connection.GoogleAccountID,
		&connection.Email,
		&connection.RefreshToken,
		&connection.NeedsReconnect,
		&connection.LastBackupAt,
		&connection.AutoBackup,
		&connection.NextBackupAt,
		&connection.BackupProblem,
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
// The last backup date is kept only when it is the same Google account; with
// another one, the next automatic backup is due at once.
func SaveDriveConnection(ctx context.Context, connection *DriveConnection, backupInterval time.Duration) error {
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
			END,
			next_backup_at = CASE
				WHEN current.google_account_id = EXCLUDED.google_account_id AND current.last_backup_at IS NOT NULL
				THEN current.last_backup_at + $5::interval
				ELSE now()
			END,
			failed_attempts = 0,
			backup_problem = NULL`,
		connection.UserID, connection.GoogleAccountID, connection.Email, connection.RefreshToken, backupInterval,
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

// SetDriveLastBackup records a saved backup, which also settles earlier failures.
func SetDriveLastBackup(ctx context.Context, userID string, at time.Time, next time.Time) error {
	return execDriveConnection(ctx,
		`UPDATE google_drive_connections
		 SET last_backup_at = $2, next_backup_at = $3, failed_attempts = 0, backup_problem = NULL
		 WHERE user_id = $1`, userID, at, next)
}

func PostponeDriveBackup(ctx context.Context, userID string, next time.Time) error {
	return execDriveConnection(ctx,
		`UPDATE google_drive_connections SET next_backup_at = $2, failed_attempts = 0 WHERE user_id = $1`, userID, next)
}

func SetDriveAutoBackup(ctx context.Context, userID string, enabled bool, backupInterval time.Duration) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	updated, err := conn.Exec(ctx,
		`UPDATE google_drive_connections
		 SET auto_backup = $2,
			next_backup_at = COALESCE(last_backup_at + $3::interval, now()),
			failed_attempts = 0,
			backup_problem = NULL
		 WHERE user_id = $1`, userID, enabled, backupInterval)
	if err == nil && updated.RowsAffected() == 0 {
		return ErrDriveConnectionNotFound
	}
	return err
}

// ClaimDueDriveBackup picks an account whose automatic backup is due and moves
// it to the retry time, so another server skips it and a crash only delays it.
// Returns ErrDriveConnectionNotFound when nothing is due.
func ClaimDueDriveBackup(ctx context.Context, retryAfter time.Duration) (string, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return "", err
	}
	defer conn.Release()

	var userID string
	err = conn.QueryRow(ctx,
		`UPDATE google_drive_connections SET next_backup_at = now() + $1::interval
		 WHERE user_id = (
			SELECT user_id FROM google_drive_connections
			WHERE auto_backup AND NOT needs_reconnect AND next_backup_at <= now()
			ORDER BY next_backup_at
			LIMIT 1
			FOR UPDATE SKIP LOCKED
		 )
		 RETURNING user_id::text`, retryAfter).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrDriveConnectionNotFound
	}
	return userID, err
}

// RecordDriveFailure counts a failed automatic backup and keeps the problem from
// the given attempt on. It reports true only the first time, when the user has
// to be told.
func RecordDriveFailure(ctx context.Context, userID string, problem string, fromAttempt int) (bool, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return false, err
	}
	defer conn.Release()

	var isNew bool
	err = conn.QueryRow(ctx,
		`WITH previous AS (
			SELECT user_id, backup_problem FROM google_drive_connections WHERE user_id = $1 FOR UPDATE
		 )
		 UPDATE google_drive_connections AS current
		 SET failed_attempts = current.failed_attempts + 1,
			backup_problem = CASE
				WHEN current.failed_attempts + 1 >= $3 THEN $2 ELSE current.backup_problem
			END
		 FROM previous
		 WHERE current.user_id = previous.user_id
		 RETURNING previous.backup_problem IS NULL AND current.backup_problem IS NOT NULL`,
		userID, problem, fromAttempt).Scan(&isNew)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	return isNew, err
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
