package db

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// CharacterModelInfo describes an assigned 3D model without its contents.
type CharacterModelInfo struct {
	Filename  string    `json:"filename"`
	SizeBytes int       `json:"size_bytes"`
	UpdatedAt time.Time `json:"updated_at"`
}

// CharacterAccount is an account and the 3D model assigned to it. Model is nil
// when the account uses the default character.
type CharacterAccount struct {
	ID       string              `json:"id"`
	Username string              `json:"username"`
	Fullname string              `json:"fullname"`
	Model    *CharacterModelInfo `json:"model"`
}

var (
	// ErrCharacterModelNotFound is returned when the account has no assigned model.
	ErrCharacterModelNotFound = errors.New("character model not found")
	// ErrCharacterAccountNotFound is returned when assigning a model to a missing account.
	ErrCharacterAccountNotFound = errors.New("character account not found")
)

// GetCharacterAccounts returns every account, ordered by name.
func GetCharacterAccounts(ctx context.Context) ([]CharacterAccount, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	rows, err := conn.Query(ctx,
		`SELECT u.id, u.username, u.fullname, m.filename, octet_length(m.data), m.updated_at
		 FROM users u
		 LEFT JOIN character_models m ON m.user_id = u.id
		 ORDER BY LOWER(u.fullname), u.username`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	accounts := []CharacterAccount{}
	for rows.Next() {
		var account CharacterAccount
		var filename *string
		var size *int
		var updatedAt *time.Time
		if err := rows.Scan(&account.ID, &account.Username, &account.Fullname, &filename, &size, &updatedAt); err != nil {
			return nil, err
		}
		if filename != nil {
			account.Model = &CharacterModelInfo{Filename: *filename, SizeBytes: *size, UpdatedAt: *updatedAt}
		}
		accounts = append(accounts, account)
	}
	return accounts, rows.Err()
}

// GetCharacterModelVersion returns when the account's model was assigned,
// without reading the model itself.
func GetCharacterModelVersion(ctx context.Context, userID string) (time.Time, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return time.Time{}, err
	}
	defer conn.Release()

	var updatedAt time.Time
	err = conn.QueryRow(ctx, `SELECT updated_at FROM character_models WHERE user_id = $1`, userID).Scan(&updatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, ErrCharacterModelNotFound
	}
	return updatedAt, err
}

// GetCharacterModel returns the contents of the account's model and when it was assigned.
func GetCharacterModel(ctx context.Context, userID string) ([]byte, time.Time, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, time.Time{}, err
	}
	defer conn.Release()

	var data []byte
	var updatedAt time.Time
	err = conn.QueryRow(ctx, `SELECT data, updated_at FROM character_models WHERE user_id = $1`, userID).
		Scan(&data, &updatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, time.Time{}, ErrCharacterModelNotFound
	}
	return data, updatedAt, err
}

// SetCharacterModel assigns a model to the account and replaces the previous one.
func SetCharacterModel(ctx context.Context, userID string, filename string, data []byte) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	_, err = conn.Exec(ctx,
		`INSERT INTO character_models (user_id, filename, data)
		 VALUES ($1, $2, $3)
		 ON CONFLICT (user_id) DO UPDATE SET filename = EXCLUDED.filename, data = EXCLUDED.data`,
		userID, filename, data,
	)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23503" {
		return ErrCharacterAccountNotFound
	}
	return err
}

// DeleteCharacterModel returns the account to the default character.
func DeleteCharacterModel(ctx context.Context, userID string) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	tag, err := conn.Exec(ctx, `DELETE FROM character_models WHERE user_id = $1`, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrCharacterModelNotFound
	}
	return nil
}
