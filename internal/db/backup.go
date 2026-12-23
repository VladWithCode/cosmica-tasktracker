package db

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

const backupTimeout = 60 * time.Second

// ErrBackupRejected is returned when PostgreSQL refuses the backup contents
// (values out of range, unknown enum values, broken constraints).
var ErrBackupRejected = errors.New("backup data rejected by database")

// BackupSchedule holds the canonical columns of a schedule_tasks row. Clock and
// calendar values travel as text because they have no timezone.
type BackupSchedule struct {
	ID              string          `db:"id" json:"id"`
	Title           string          `db:"title" json:"title"`
	Description     *string         `db:"description" json:"description"`
	StartTime       *string         `db:"start_time" json:"start_time"`
	EndTime         *string         `db:"end_time" json:"end_time"`
	StartDate       *string         `db:"start_date" json:"start_date"`
	EndDate         *string         `db:"end_date" json:"end_date"`
	DurationMinutes *int            `db:"duration_minutes" json:"duration_minutes"`
	TargetCount     *int            `db:"target_count" json:"target_count"`
	IsRequired      bool            `db:"is_required" json:"is_required"`
	Repeating       bool            `db:"repeating" json:"repeating"`
	RepeatFrequency *string         `db:"repeat_frequency" json:"repeat_frequency"`
	RepeatWeekdays  []int           `db:"repeat_weekdays" json:"repeat_weekdays"`
	RepeatInterval  *int            `db:"repeat_interval" json:"repeat_interval"`
	RepeatEndDate   *time.Time      `db:"repeat_end_date" json:"repeat_end_date"`
	Frequency       string          `db:"frequency" json:"frequency"`
	FrequencyConfig json.RawMessage `db:"frequency_config" json:"frequency_config"`
	Category        *string         `db:"category" json:"category"`
	Status          string          `db:"status" json:"status"`
	Priority        string          `db:"priority" json:"priority"`
	CreatedAt       time.Time       `db:"created_at" json:"created_at"`
	UpdatedAt       time.Time       `db:"updated_at" json:"updated_at"`
}

type BackupTask struct {
	ID           string     `db:"id" json:"id"`
	ScheduleID   *string    `db:"schedule_id" json:"schedule_id"`
	Title        *string    `db:"title" json:"title"`
	Description  *string    `db:"description" json:"description"`
	Date         time.Time  `db:"date" json:"date"`
	Status       string     `db:"status" json:"status"`
	CompletedAt  *time.Time `db:"completed_at" json:"completed_at"`
	ActualStart  *time.Time `db:"actual_start" json:"actual_start"`
	ActualEnd    *time.Time `db:"actual_end" json:"actual_end"`
	CurrentCount int        `db:"current_count" json:"current_count"`
	TargetCount  *int       `db:"target_count" json:"target_count"`
	Notes        *string    `db:"notes" json:"notes"`
	CreatedAt    time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt    time.Time  `db:"updated_at" json:"updated_at"`

	// Per-instance overrides of schedule fields. Nil means "use the schedule".
	StartTime       *string `db:"start_time" json:"start_time"`
	EndTime         *string `db:"end_time" json:"end_time"`
	DurationMinutes *int    `db:"duration_minutes" json:"duration_minutes"`
	Priority        *string `db:"priority" json:"priority"`
	IsRequired      *bool   `db:"is_required" json:"is_required"`
	Category        *string `db:"category" json:"category"`
}

type BackupCompletion struct {
	ID          string     `db:"id" json:"id"`
	TaskID      string     `db:"task_id" json:"task_id"`
	CompletedAt time.Time  `db:"completed_at" json:"completed_at"`
	ActualStart *time.Time `db:"actual_start" json:"actual_start"`
	ActualEnd   *time.Time `db:"actual_end" json:"actual_end"`
	Count       int        `db:"count" json:"count"`
	Notes       *string    `db:"notes" json:"notes"`
}

type BackupNote struct {
	ID        string    `db:"id" json:"id"`
	Title     string    `db:"title" json:"title"`
	Content   string    `db:"content" json:"content"`
	CreatedAt time.Time `db:"created_at" json:"created_at"`
	UpdatedAt time.Time `db:"updated_at" json:"updated_at"`
}

type BackupStore struct {
	ID         string     `db:"id" json:"id"`
	Name       string     `db:"name" json:"name"`
	ArchivedAt *time.Time `db:"archived_at" json:"archived_at"`
	CreatedAt  time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt  time.Time  `db:"updated_at" json:"updated_at"`
}

type BackupProduct struct {
	ID         string     `db:"id" json:"id"`
	Name       string     `db:"name" json:"name"`
	Unit       string     `db:"unit" json:"unit"`
	Category   string     `db:"category" json:"category"`
	ArchivedAt *time.Time `db:"archived_at" json:"archived_at"`
	CreatedAt  time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt  time.Time  `db:"updated_at" json:"updated_at"`
}

type BackupTicketItem struct {
	ProductID  string `db:"product_id" json:"product_id"`
	Packages   int    `db:"packages" json:"packages"`
	Size       int    `db:"size" json:"size"`
	TotalCents int    `db:"total_cents" json:"total_cents"`
	IsOffer    bool   `db:"is_offer" json:"is_offer"`
}

type BackupTicket struct {
	ID        string             `db:"id" json:"id"`
	StoreID   string             `db:"store_id" json:"store_id"`
	Kind      string             `db:"kind" json:"kind"`
	Date      string             `db:"date" json:"date"`
	CreatedAt time.Time          `db:"created_at" json:"created_at"`
	UpdatedAt time.Time          `db:"updated_at" json:"updated_at"`
	Items     []BackupTicketItem `db:"items" json:"items"`
}

type BackupShoppingItem struct {
	ProductID string    `db:"product_id" json:"product_id"`
	Packages  int       `db:"packages" json:"packages"`
	Size      int       `db:"size" json:"size"`
	Checked   bool      `db:"checked" json:"checked"`
	CreatedAt time.Time `db:"created_at" json:"created_at"`
}

type BackupData struct {
	Schedules    []BackupSchedule     `json:"schedules"`
	Tasks        []BackupTask         `json:"tasks"`
	Completions  []BackupCompletion   `json:"completions"`
	Notes        []BackupNote         `json:"notes"`
	Stores       []BackupStore        `json:"stores"`
	Products     []BackupProduct      `json:"products"`
	Tickets      []BackupTicket       `json:"tickets"`
	ShoppingList []BackupShoppingItem `json:"shopping_list"`
}

// IsEmpty does not look at the shopping list, which always has its products.
func (data *BackupData) IsEmpty() bool {
	return len(data.Schedules)+len(data.Tasks)+len(data.Completions)+len(data.Notes)+
		len(data.Stores)+len(data.Products)+len(data.Tickets) == 0
}

type BackupCount struct {
	New      int `json:"new"`
	Existing int `json:"existing"`
}

type BackupRestoreResult struct {
	Schedules    BackupCount `json:"schedules"`
	Tasks        BackupCount `json:"tasks"`
	Completions  BackupCount `json:"completions"`
	Notes        BackupCount `json:"notes"`
	Stores       BackupCount `json:"stores"`
	Products     BackupCount `json:"products"`
	Tickets      BackupCount `json:"tickets"`
	ShoppingList BackupCount `json:"shopping_list"`
}

// ExportBackupData reads everything a user can back up from one snapshot, so
// completions never point to tasks missing from the same backup.
func ExportBackupData(ctx context.Context, userID string) (*BackupData, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(ctx, backupTimeout)
	defer cancel()

	tx, err := conn.BeginTx(ctx, pgx.TxOptions{
		IsoLevel:   pgx.RepeatableRead,
		AccessMode: pgx.ReadOnly,
	})
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	data := &BackupData{}
	if data.Schedules, err = collectBackupRows[BackupSchedule](ctx, tx, `SELECT
			id,
			title,
			description,
			schedule_start_time::text AS start_time,
			schedule_end_time::text AS end_time,
			to_char(start_date, 'YYYY-MM-DD') AS start_date,
			to_char(end_date, 'YYYY-MM-DD') AS end_date,
			duration_minutes,
			target_count,
			is_required,
			repeating,
			repeat_frequency,
			repeat_weekdays,
			repeat_interval,
			repeat_end_date,
			frequency::text AS frequency,
			frequency_config,
			category,
			status_level::text AS status,
			priority_level::text AS priority,
			created_at,
			updated_at
		FROM schedule_tasks
		WHERE user_id = $1
		ORDER BY created_at, id`, userID); err != nil {
		return nil, fmt.Errorf("export schedules: %w", err)
	}
	if data.Tasks, err = collectBackupRows[BackupTask](ctx, tx, `SELECT
			t.id,
			t.schedule_task_id AS schedule_id,
			t.title,
			t.description,
			t.date,
			t.status_level::text AS status,
			t.completed_at,
			t.actual_start,
			t.actual_end,
			t.current_count,
			t.target_count,
			t.notes,
			t.created_at,
			t.updated_at,
			t.start_time::text AS start_time,
			t.end_time::text AS end_time,
			t.duration_minutes,
			t.priority_level::text AS priority,
			t.is_required,
			t.category
		FROM tasks t
		LEFT JOIN schedule_tasks st ON st.id = t.schedule_task_id
		WHERE t.user_id = $1
		  AND (t.schedule_task_id IS NULL OR st.user_id = $1)
		ORDER BY t.date, t.id`, userID); err != nil {
		return nil, fmt.Errorf("export tasks: %w", err)
	}
	if data.Completions, err = collectBackupRows[BackupCompletion](ctx, tx, `SELECT
			c.id,
			c.task_id,
			c.completed_at,
			c.actual_start,
			c.actual_end,
			c.count,
			c.notes
		FROM task_completions c
		JOIN tasks t ON t.id = c.task_id
		LEFT JOIN schedule_tasks st ON st.id = t.schedule_task_id
		WHERE c.user_id = $1
		  AND t.user_id = $1
		  AND (t.schedule_task_id IS NULL OR st.user_id = $1)
		ORDER BY c.completed_at, c.id`, userID); err != nil {
		return nil, fmt.Errorf("export completions: %w", err)
	}
	if data.Notes, err = collectBackupRows[BackupNote](ctx, tx, `SELECT id, title, content, created_at, updated_at
		FROM notes
		WHERE user_id = $1
		ORDER BY created_at, id`, userID); err != nil {
		return nil, fmt.Errorf("export notes: %w", err)
	}
	if err := exportBackupMarket(ctx, tx, userID, data); err != nil {
		return nil, err
	}

	return data, nil
}

func collectBackupRows[T any](ctx context.Context, tx pgx.Tx, query string, args ...any) ([]T, error) {
	rows, err := tx.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[T])
}

// RestoreBackupData adds the rows missing from the user's account and leaves
// existing rows untouched. With dryRun the same work runs and is rolled back,
// so the preview counts always match what a real restore would do.
//
// Every row is written under userID; data must already be validated, with all
// references resolvable inside data itself.
func RestoreBackupData(ctx context.Context, userID string, data *BackupData, dryRun bool) (*BackupRestoreResult, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	ctx, cancel := context.WithTimeout(ctx, backupTimeout)
	defer cancel()

	tx, err := conn.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	// Serializes concurrent restores of the same account.
	if _, err := tx.Exec(ctx, `SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE`, userID); err != nil {
		return nil, err
	}

	result := &BackupRestoreResult{}
	scheduleIDs, err := restoreBackupSchedules(ctx, tx, userID, data.Schedules, &result.Schedules)
	if err != nil {
		return nil, backupWriteError("schedules", err)
	}
	taskIDs, err := restoreBackupTasks(ctx, tx, userID, data.Tasks, scheduleIDs, &result.Tasks)
	if err != nil {
		return nil, backupWriteError("tasks", err)
	}
	if err := restoreBackupCompletions(ctx, tx, userID, data.Completions, taskIDs, &result.Completions); err != nil {
		return nil, backupWriteError("completions", err)
	}
	if err := restoreBackupNotes(ctx, tx, userID, data.Notes, &result.Notes); err != nil {
		return nil, backupWriteError("notes", err)
	}
	if err := restoreBackupMarket(ctx, tx, userID, data, result); err != nil {
		return nil, backupWriteError("market", err)
	}

	if dryRun {
		return result, nil
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return result, nil
}

func backupWriteError(section string, err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && (strings.HasPrefix(pgErr.Code, "22") || strings.HasPrefix(pgErr.Code, "23")) {
		return fmt.Errorf("%w: %s: %w", ErrBackupRejected, section, err)
	}
	return fmt.Errorf("restore %s: %w", section, err)
}

type backupTarget struct {
	id     string
	exists bool
}

// resolveBackupIDs decides which row each backup ID maps to. IDs are kept when
// possible. An ID already used by another account gets a new one derived from
// the user, so restoring the same file again finds the rows it created before.
func resolveBackupIDs(ctx context.Context, tx pgx.Tx, table string, userID string, ids []string) (map[string]backupTarget, error) {
	namespace, err := uuid.Parse(userID)
	if err != nil {
		return nil, err
	}

	derived := make(map[string]string, len(ids))
	candidates := make([]string, 0, len(ids)*2)
	for _, id := range ids {
		derived[id] = uuid.NewSHA1(namespace, []byte(id)).String()
		candidates = append(candidates, id, derived[id])
	}

	rows, err := tx.Query(
		ctx,
		`SELECT id::text, user_id = $1 FROM `+pgx.Identifier{table}.Sanitize()+` WHERE id = ANY($2::uuid[])`,
		userID,
		candidates,
	)
	if err != nil {
		return nil, err
	}
	owned := make(map[string]bool)
	var (
		foundID string
		isOwner bool
	)
	if _, err := pgx.ForEachRow(rows, []any{&foundID, &isOwner}, func() error {
		owned[foundID] = isOwner
		return nil
	}); err != nil {
		return nil, err
	}

	targets := make(map[string]backupTarget, len(ids))
	for _, id := range ids {
		isOwner, taken := owned[id]
		switch {
		case isOwner:
			targets[id] = backupTarget{id: id, exists: true}
		case owned[derived[id]]:
			targets[id] = backupTarget{id: derived[id], exists: true}
		case taken:
			targets[id] = backupTarget{id: derived[id]}
		default:
			targets[id] = backupTarget{id: id}
		}
	}
	return targets, nil
}

func restoreBackupSchedules(ctx context.Context, tx pgx.Tx, userID string, schedules []BackupSchedule, count *BackupCount) (map[string]backupTarget, error) {
	ids := make([]string, len(schedules))
	for i := range schedules {
		ids[i] = schedules[i].ID
	}
	targets, err := resolveBackupIDs(ctx, tx, "schedule_tasks", userID, ids)
	if err != nil {
		return nil, err
	}

	batch := &pgx.Batch{}
	for i := range schedules {
		schedule := &schedules[i]
		target := targets[schedule.ID]
		if target.exists {
			count.Existing++
			continue
		}
		count.New++
		batch.Queue(
			`INSERT INTO schedule_tasks (
				id, user_id, created_by, title, description,
				start_time, end_time, schedule_start_time, schedule_end_time,
				start_date, end_date, duration, duration_minutes, target_count,
				required, is_required, repeating, repeat_frequency, repeat_weekdays,
				repeat_interval, repeat_end_date, frequency, frequency_config, category,
				status, status_level, priority, priority_level, created_at, updated_at
			) VALUES (
				@id, @userID, @userID, @title, @description,
				(CURRENT_DATE + @startTime::text::time)::timestamptz,
				(CURRENT_DATE + @endTime::text::time)::timestamptz,
				@startTime::text::time, @endTime::text::time,
				@startDate::text::date, @endDate::text::date,
				@durationMinutes, @durationMinutes, @targetCount,
				@isRequired, @isRequired, @repeating, @repeatFrequency, @repeatWeekdays,
				@repeatInterval, @repeatEndDate, @frequency, @frequencyConfig, @category,
				@status::text, @status::text::schedule_status,
				@legacyPriority, @priority, @createdAt, @updatedAt
			)`,
			pgx.NamedArgs{
				"id":              target.id,
				"userID":          userID,
				"title":           schedule.Title,
				"description":     schedule.Description,
				"startTime":       schedule.StartTime,
				"endTime":         schedule.EndTime,
				"startDate":       schedule.StartDate,
				"endDate":         schedule.EndDate,
				"durationMinutes": schedule.DurationMinutes,
				"targetCount":     schedule.TargetCount,
				"isRequired":      schedule.IsRequired,
				"repeating":       schedule.Repeating,
				"repeatFrequency": schedule.RepeatFrequency,
				"repeatWeekdays":  schedule.RepeatWeekdays,
				"repeatInterval":  schedule.RepeatInterval,
				"repeatEndDate":   schedule.RepeatEndDate,
				"frequency":       schedule.Frequency,
				"frequencyConfig": schedule.FrequencyConfig,
				"category":        schedule.Category,
				"status":          schedule.Status,
				"legacyPriority":  legacyPriority(ScheduleTaskPriority(schedule.Priority)),
				"priority":        schedule.Priority,
				"createdAt":       schedule.CreatedAt,
				"updatedAt":       schedule.UpdatedAt,
			},
		)
	}
	return targets, tx.SendBatch(ctx, batch).Close()
}

func restoreBackupTasks(ctx context.Context, tx pgx.Tx, userID string, tasks []BackupTask, scheduleIDs map[string]backupTarget, count *BackupCount) (map[string]backupTarget, error) {
	ids := make([]string, len(tasks))
	for i := range tasks {
		ids[i] = tasks[i].ID
	}
	targets, err := resolveBackupIDs(ctx, tx, "tasks", userID, ids)
	if err != nil {
		return nil, err
	}
	if err := matchGeneratedTasks(ctx, tx, userID, tasks, scheduleIDs, targets); err != nil {
		return nil, err
	}

	batch := &pgx.Batch{}
	for i := range tasks {
		task := &tasks[i]
		target := targets[task.ID]
		if target.exists {
			count.Existing++
			continue
		}
		count.New++

		var scheduleID *string
		if task.ScheduleID != nil {
			id := scheduleIDs[*task.ScheduleID].id
			scheduleID = &id
		}
		batch.Queue(
			`INSERT INTO tasks (
				id, user_id, schedule_task_id, title, description, date,
				status, status_level, completed_at, actual_start, actual_end,
				current_count, target_count, notes, created_at, updated_at,
				start_time, end_time, duration_minutes, priority_level, is_required, category
			) VALUES (
				@id, @userID, @scheduleID, @title, @description, @date,
				@status::text, @status::text::task_status, @completedAt, @actualStart, @actualEnd,
				@currentCount, @targetCount, @notes, @createdAt, @updatedAt,
				@startTime::text::time, @endTime::text::time, @durationMinutes,
				@priority, @isRequired, @category
			)`,
			pgx.NamedArgs{
				"id":              target.id,
				"userID":          userID,
				"scheduleID":      scheduleID,
				"title":           task.Title,
				"description":     task.Description,
				"date":            task.Date,
				"status":          task.Status,
				"completedAt":     task.CompletedAt,
				"actualStart":     task.ActualStart,
				"actualEnd":       task.ActualEnd,
				"currentCount":    task.CurrentCount,
				"targetCount":     task.TargetCount,
				"notes":           task.Notes,
				"createdAt":       task.CreatedAt,
				"updatedAt":       task.UpdatedAt,
				"startTime":       task.StartTime,
				"endTime":         task.EndTime,
				"durationMinutes": task.DurationMinutes,
				"priority":        task.Priority,
				"isRequired":      task.IsRequired,
				"category":        task.Category,
			},
		)
	}
	return targets, tx.SendBatch(ctx, batch).Close()
}

// matchGeneratedTasks points backup tasks at the task the generator already
// created for the same routine and day, instead of adding a second one. Days
// are compared in the database so they follow the session timezone.
func matchGeneratedTasks(ctx context.Context, tx pgx.Tx, userID string, tasks []BackupTask, scheduleIDs map[string]backupTarget, targets map[string]backupTarget) error {
	var (
		taskIDs     []string
		scheduleFor []string
		dates       []time.Time
	)
	for i := range tasks {
		if tasks[i].ScheduleID == nil || targets[tasks[i].ID].exists {
			continue
		}
		schedule := scheduleIDs[*tasks[i].ScheduleID]
		if !schedule.exists {
			continue
		}
		taskIDs = append(taskIDs, tasks[i].ID)
		scheduleFor = append(scheduleFor, schedule.id)
		dates = append(dates, tasks[i].Date)
	}
	if len(taskIDs) == 0 {
		return nil
	}

	rows, err := tx.Query(
		ctx,
		`SELECT DISTINCT ON (b.id) b.id::text, t.id::text
		FROM unnest($2::uuid[], $3::uuid[], $4::timestamptz[]) AS b(id, schedule_id, date)
		JOIN tasks t
			ON t.user_id = $1
			AND t.schedule_task_id = b.schedule_id
			AND DATE(t.date) = DATE(b.date)
		ORDER BY b.id, t.created_at, t.id`,
		userID,
		taskIDs,
		scheduleFor,
		dates,
	)
	if err != nil {
		return err
	}
	var backupID, existingID string
	_, err = pgx.ForEachRow(rows, []any{&backupID, &existingID}, func() error {
		targets[backupID] = backupTarget{id: existingID, exists: true}
		return nil
	})
	return err
}

func restoreBackupCompletions(ctx context.Context, tx pgx.Tx, userID string, completions []BackupCompletion, taskIDs map[string]backupTarget, count *BackupCount) error {
	ids := make([]string, len(completions))
	for i := range completions {
		ids[i] = completions[i].ID
	}
	targets, err := resolveBackupIDs(ctx, tx, "task_completions", userID, ids)
	if err != nil {
		return err
	}

	batch := &pgx.Batch{}
	for i := range completions {
		completion := &completions[i]
		target := targets[completion.ID]
		if target.exists {
			count.Existing++
			continue
		}
		count.New++
		batch.Queue(
			`INSERT INTO task_completions (
				id, task_id, user_id, completed_at, actual_start, actual_end, count, notes
			) VALUES (
				@id, @taskID, @userID, @completedAt, @actualStart, @actualEnd, @count, @notes
			)`,
			pgx.NamedArgs{
				"id":          target.id,
				"taskID":      taskIDs[completion.TaskID].id,
				"userID":      userID,
				"completedAt": completion.CompletedAt,
				"actualStart": completion.ActualStart,
				"actualEnd":   completion.ActualEnd,
				"count":       completion.Count,
				"notes":       completion.Notes,
			},
		)
	}
	return tx.SendBatch(ctx, batch).Close()
}

func restoreBackupNotes(ctx context.Context, tx pgx.Tx, userID string, notes []BackupNote, count *BackupCount) error {
	ids := make([]string, len(notes))
	for i := range notes {
		ids[i] = notes[i].ID
	}
	targets, err := resolveBackupIDs(ctx, tx, "notes", userID, ids)
	if err != nil {
		return err
	}

	batch := &pgx.Batch{}
	for i := range notes {
		note := &notes[i]
		target := targets[note.ID]
		if target.exists {
			count.Existing++
			continue
		}
		count.New++
		batch.Queue(
			`INSERT INTO notes (id, user_id, title, content, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6)`,
			target.id, userID, note.Title, note.Content, note.CreatedAt, note.UpdatedAt,
		)
	}
	return tx.SendBatch(ctx, batch).Close()
}
