package db

import (
	"context"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"golang.org/x/crypto/bcrypt"
)

type User struct {
	ID       string `db:"id" json:"id"`
	Fullname string `db:"fullname" json:"fullname" binding:"required"`
	Password string `db:"password" json:"password" binding:"required"`
	Username string `db:"username" json:"username" binding:"required"`
	Role     string `db:"role" json:"role"`
	Email    string `db:"email" json:"email,omitempty"`

	CreatedAt time.Time `db:"created_at" json:"createdAt,omitzero"`
	UpdatedAt time.Time `db:"updated_at" json:"updatedAt,omitzero"`
}

// ValidatePass compares the provided string against the user's password
// returns an error if the passwords don't match
// returns nil otherwise
func (u *User) ValidatePass(pw string) error {
	return bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(pw))
}

// HashPass hashes the provided password
// and updates the user's password to the hashed value
func (u *User) HashPass(pw string) error {
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(pw), BcryptCost)

	if err != nil {
		return err
	}

	u.Password = string(hashedPassword)

	return nil
}

const (
	BcryptCost     int    = 12
	RoleSuperAdmin string = "superadmin"
	RoleAdmin      string = "admin"
	RoleUser       string = "user"
)

func CreateUser(ctx context.Context, user *User) error {
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(user.Password), BcryptCost)

	if err != nil {
		return err
	}

	userCopy := *user
	userCopy.Password = string(hashedPassword)

	return InsertUser(ctx, &userCopy)
}

func InsertUser(ctx context.Context, user *User) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	_, err = conn.Exec(
		ctx,
		"INSERT INTO users (id, fullname, password, username, role, email) VALUES ($1, $2, $3, $4, $5, $6)",
		user.ID,
		user.Fullname,
		user.Password,
		user.Username,
		user.Role,
		nullableText(user.Email),
	)

	return err
}

func GetUserByID(ctx context.Context, id string) (*User, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	row := conn.QueryRow(
		ctx,
		"SELECT id, fullname, password, username, role, email FROM users WHERE id = $1",
		id,
	)
	return scanUser(row)
}

func GetUserByUsername(ctx context.Context, username string) (*User, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	row := conn.QueryRow(
		ctx,
		"SELECT id, fullname, password, username, role, email FROM users WHERE username = $1",
		username,
	)
	return scanUser(row)
}

func UserExistsByUsername(ctx context.Context, username string) (bool, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return false, err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	var exists bool
	err = conn.QueryRow(
		ctx,
		"SELECT EXISTS (SELECT 1 FROM users WHERE LOWER(username) = LOWER($1))",
		username,
	).Scan(&exists)

	return exists, err
}

func UserExistsByEmail(ctx context.Context, email string) (bool, error) {
	return EmailTakenByOtherUser(ctx, email, "")
}

// EmailTakenByOtherUser reports whether a user other than exceptUserID holds
// the email, compared case-insensitively. An empty exceptUserID checks all users.
func EmailTakenByOtherUser(ctx context.Context, email string, exceptUserID string) (bool, error) {
	if strings.TrimSpace(email) == "" {
		return false, nil
	}

	conn, err := GetConn(ctx)
	if err != nil {
		return false, err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	var exists bool
	err = conn.QueryRow(
		ctx,
		"SELECT EXISTS (SELECT 1 FROM users WHERE email IS NOT NULL AND email <> '' AND LOWER(email) = LOWER($1) AND id::text <> $2)",
		email,
		exceptUserID,
	).Scan(&exists)

	return exists, err
}

func UpdateUser(ctx context.Context, user *User) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	_, err = conn.Exec(
		ctx,
		"UPDATE users SET fullname = $1, password = $2, username = $3, role = $4, email = $5 WHERE id = $6",
		user.Fullname,
		user.Password,
		user.Username,
		user.Role,
		nullableText(user.Email),
		user.ID,
	)

	if err != nil {
		return err
	}

	return nil
}

func UpdateUserPassword(ctx context.Context, userID string, hashedPassword string) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	_, err = conn.Exec(
		ctx,
		"UPDATE users SET password = $1 WHERE id = $2",
		hashedPassword,
		userID,
	)
	return err
}

// DeleteUser removes the account and everything it owns. Routines it created for
// other people stay with them.
func DeleteUser(ctx context.Context, userID string) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	for _, query := range []string{
		// Keeps the task generator from adding rows meanwhile.
		`SELECT 1 FROM users WHERE id = $1 FOR UPDATE`,
		`SELECT set_config('app.deleted_user', $1::uuid::text, true)`,
		`UPDATE schedule_tasks SET created_by = user_id WHERE created_by = $1 AND user_id <> $1`,
		`DELETE FROM task_completions WHERE user_id = $1`,
		`DELETE FROM tasks WHERE user_id = $1`,
		`DELETE FROM schedule_tasks WHERE user_id = $1`,
		`DELETE FROM users WHERE id = $1`,
	} {
		if _, err := tx.Exec(ctx, query, userID); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

// IsLastSuperAdmin reports whether the account is the only superadmin left.
func IsLastSuperAdmin(ctx context.Context, userID string) (bool, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return false, err
	}
	defer conn.Release()

	var isLast bool
	err = conn.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND role = $2)
			AND NOT EXISTS (SELECT 1 FROM users WHERE id <> $1 AND role = $2)`,
		userID, RoleSuperAdmin,
	).Scan(&isLast)
	return isLast, err
}

func nullableText(value string) interface{} {
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		return nil
	}

	return trimmed
}

func scanUser(row pgx.Row) (*User, error) {
	var user User
	var email pgtype.Text

	err := row.Scan(
		&user.ID,
		&user.Fullname,
		&user.Password,
		&user.Username,
		&user.Role,
		&email,
	)

	if err != nil {
		return nil, err
	}

	if email.Valid {
		user.Email = email.String
	}

	return &user, nil
}
