package db

import (
	"context"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

// Note represents a user-scoped text note.
type Note struct {
	ID        string    `json:"id"`
	UserID    string    `json:"user_id"`
	Title     string    `json:"title"`
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

var (
	// ErrNoteNotFound is returned when a note doesn't exist or isn't owned by the user.
	ErrNoteNotFound = errors.New("note not found")
	// ErrNoteContentEmpty is returned when note content is empty/whitespace.
	ErrNoteContentEmpty = errors.New("note content cannot be empty")
	// ErrNoteTitleTooLong is returned when a title exceeds NoteTitleMaxLength.
	ErrNoteTitleTooLong = errors.New("note title too long")
)

// NoteTitleMaxLength is counted in characters, as the table's constraint does.
const NoteTitleMaxLength = 120

const noteColumns = "id, user_id, title, content, created_at, updated_at"

func scanNote(row pgx.Row) (*Note, error) {
	var n Note
	if err := row.Scan(&n.ID, &n.UserID, &n.Title, &n.Content, &n.CreatedAt, &n.UpdatedAt); err != nil {
		return nil, err
	}
	return &n, nil
}

func collectNotes(rows pgx.Rows) ([]Note, error) {
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Note, error) {
		note, err := scanNote(row)
		if err != nil {
			return Note{}, err
		}
		return *note, nil
	})
}

// normalizeNoteTitle keeps a title on one line.
func normalizeNoteTitle(title string) (string, error) {
	normalized := strings.Join(strings.Fields(title), " ")
	if utf8.RuneCountInString(normalized) > NoteTitleMaxLength {
		return "", ErrNoteTitleTooLong
	}
	return normalized, nil
}

// GetNotesByDate returns all notes for the given user whose created_at falls
// within the provided local date (truncated to day). Results ordered created_at DESC.
func GetNotesByDate(ctx context.Context, userID string, date time.Time) ([]Note, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	rows, err := conn.Query(ctx,
		`SELECT `+noteColumns+`
		 FROM notes
		 WHERE user_id = $1
		   AND DATE(created_at) = DATE($2::timestamptz)
		 ORDER BY created_at DESC`,
		userID, date,
	)
	if err != nil {
		return nil, err
	}
	return collectNotes(rows)
}

// GetNotesForExport returns the user's notes from oldest to newest, limited to
// the days from and to, both included, unless they are nil. Days are counted
// with the same DATE(created_at) expression GetNotesByDate filters on.
func GetNotesForExport(ctx context.Context, userID string, from *time.Time, to *time.Time) ([]Note, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	rows, err := conn.Query(ctx,
		`SELECT `+noteColumns+`
		 FROM notes
		 WHERE user_id = $1
		   AND ($2::date IS NULL OR DATE(created_at) >= $2::date)
		   AND ($3::date IS NULL OR DATE(created_at) <= $3::date)
		 ORDER BY created_at, id`,
		userID, from, to,
	)
	if err != nil {
		return nil, err
	}
	return collectNotes(rows)
}

// NoteHistoryDay is the note count for a single local calendar day.
type NoteHistoryDay struct {
	Date  string `json:"date"`
	Total int    `json:"total"`
}

// NoteHistoryRange is the per-day note activity over an inclusive date range.
type NoteHistoryRange struct {
	From string           `json:"from"`
	To   string           `json:"to"`
	Days []NoteHistoryDay `json:"days"`
}

// GetNotesHistory returns the note count per day for the given user over the
// inclusive range [from, to]. Days without notes are omitted. Days are bucketed
// with the same DATE(created_at) expression GetNotesByDate filters on, so a
// day's count always matches the notes that day's listing returns.
func GetNotesHistory(ctx context.Context, userID string, from time.Time, to time.Time) (*NoteHistoryRange, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	rows, err := conn.Query(ctx,
		`SELECT DATE(created_at) AS day, COUNT(*) AS total
		 FROM notes
		 WHERE user_id = $1
		   AND DATE(created_at) BETWEEN $2::date AND $3::date
		 GROUP BY DATE(created_at)
		 ORDER BY day ASC`,
		userID, from, to,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	history := &NoteHistoryRange{
		From: from.Format("2006-01-02"),
		To:   to.Format("2006-01-02"),
		Days: []NoteHistoryDay{},
	}
	for rows.Next() {
		var day time.Time
		var total int
		if err := rows.Scan(&day, &total); err != nil {
			return nil, err
		}
		history.Days = append(history.Days, NoteHistoryDay{
			Date:  day.Format("2006-01-02"),
			Total: total,
		})
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return history, nil
}

// GetNoteByID fetches a single note owned by userID.
// Returns ErrNoteNotFound if missing or owner mismatch.
func GetNoteByID(ctx context.Context, noteID string, userID string) (*Note, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	note, err := scanNote(conn.QueryRow(ctx,
		`SELECT `+noteColumns+`
		 FROM notes
		 WHERE id = $1 AND user_id = $2`,
		noteID, userID,
	))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNoteNotFound
		}
		return nil, err
	}
	return note, nil
}

// CreateNote inserts a new note for the user. Content is trimmed; empty rejected.
// The title may be empty.
func CreateNote(ctx context.Context, userID string, title string, content string) (*Note, error) {
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return nil, ErrNoteContentEmpty
	}
	title, err := normalizeNoteTitle(title)
	if err != nil {
		return nil, err
	}

	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	return scanNote(conn.QueryRow(ctx,
		`INSERT INTO notes (user_id, title, content)
		 VALUES ($1, $2, $3)
		 RETURNING `+noteColumns,
		userID, title, trimmed,
	))
}

// UpdateNote updates the content of a note, and its title unless nil. Caller
// must own the note.
// Returns ErrNoteNotFound if note doesn't exist or owner mismatch.
func UpdateNote(ctx context.Context, noteID string, userID string, title *string, content string) (*Note, error) {
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return nil, ErrNoteContentEmpty
	}
	if title != nil {
		normalized, err := normalizeNoteTitle(*title)
		if err != nil {
			return nil, err
		}
		title = &normalized
	}

	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	note, err := scanNote(conn.QueryRow(ctx,
		`UPDATE notes
		 SET content = $1, title = COALESCE($2, title)
		 WHERE id = $3 AND user_id = $4
		 RETURNING `+noteColumns,
		trimmed, title, noteID, userID,
	))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNoteNotFound
		}
		return nil, err
	}
	return note, nil
}

// DeleteNote deletes a note. Caller must own it.
// Returns ErrNoteNotFound if note missing or owner mismatch.
func DeleteNote(ctx context.Context, noteID string, userID string) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	cmd, err := conn.Exec(ctx,
		`DELETE FROM notes WHERE id = $1 AND user_id = $2`,
		noteID, userID,
	)
	if err != nil {
		return err
	}
	if cmd.RowsAffected() == 0 {
		return ErrNoteNotFound
	}
	return nil
}
