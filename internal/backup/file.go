// Package backup defines the portable file format for user backups.
package backup

import (
	"bufio"
	"compress/gzip"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/vladwithcode/tasktracker/internal/db"
)

const (
	appID = "cosmica-tasktracker"

	// SchemaVersion must grow whenever a change to File stops older readers
	// from restoring it correctly.
	SchemaVersion = 2

	// MaxUploadBytes limits the file as received.
	MaxUploadBytes = 10 << 20
	// maxContentBytes limits the decompressed JSON, so a small gzip file
	// cannot expand without bound.
	maxContentBytes = 64 << 20
)

var (
	ErrInvalidFile        = errors.New("invalid backup file")
	ErrUnsupportedVersion = errors.New("unsupported backup version")
	ErrTooLarge           = errors.New("backup file too large")
)

type File struct {
	App           string    `json:"app"`
	SchemaVersion int       `json:"schema_version"`
	ExportedAt    time.Time `json:"exported_at"`
	db.BackupData
}

func NewFile(data *db.BackupData, exportedAt time.Time) *File {
	return &File{
		App:           appID,
		SchemaVersion: SchemaVersion,
		ExportedAt:    exportedAt,
		BackupData:    *data,
	}
}

func Encode(w io.Writer, file *File) error {
	compressed := gzip.NewWriter(w)
	if err := json.NewEncoder(compressed).Encode(file); err != nil {
		return err
	}
	return compressed.Close()
}

// Decode reads and validates a backup. Plain JSON is accepted too, because some
// browsers decompress .gz downloads on their own.
func Decode(r io.Reader) (*File, error) {
	buffered := bufio.NewReader(r)
	var source io.Reader = buffered
	if magic, _ := buffered.Peek(2); len(magic) == 2 && magic[0] == 0x1f && magic[1] == 0x8b {
		compressed, err := gzip.NewReader(buffered)
		if err != nil {
			return nil, invalidf("gzip: %w", err)
		}
		defer compressed.Close()
		source = compressed
	}

	content, err := io.ReadAll(io.LimitReader(source, maxContentBytes+1))
	if err != nil {
		return nil, invalidf("read: %w", err)
	}
	if len(content) > maxContentBytes {
		return nil, ErrTooLarge
	}

	var header struct {
		App           string `json:"app"`
		SchemaVersion int    `json:"schema_version"`
	}
	if err := json.Unmarshal(content, &header); err != nil {
		return nil, invalidf("json: %w", err)
	}
	if header.App != appID {
		return nil, invalidf("unknown app %q", header.App)
	}
	if header.SchemaVersion < 1 {
		return nil, invalidf("missing schema version")
	}
	if header.SchemaVersion > SchemaVersion {
		return nil, fmt.Errorf("%w: %d", ErrUnsupportedVersion, header.SchemaVersion)
	}

	file := &File{}
	if err := json.Unmarshal(content, file); err != nil {
		return nil, invalidf("json: %w", err)
	}
	if err := file.validate(); err != nil {
		return nil, err
	}
	return file, nil
}

func invalidf(format string, args ...any) error {
	return fmt.Errorf("%w: %w", ErrInvalidFile, fmt.Errorf(format, args...))
}

func (f *File) validate() error {
	if f.ExportedAt.IsZero() {
		return invalidf("missing export date")
	}

	scheduleIDs := make(map[string]bool, len(f.Schedules))
	for i := range f.Schedules {
		schedule := &f.Schedules[i]
		if err := registerID(scheduleIDs, &schedule.ID); err != nil {
			return invalidf("schedule %d: %w", i, err)
		}
		if err := validateSchedule(schedule); err != nil {
			return invalidf("schedule %d: %w", i, err)
		}
	}

	taskIDs := make(map[string]bool, len(f.Tasks))
	for i := range f.Tasks {
		task := &f.Tasks[i]
		if err := registerID(taskIDs, &task.ID); err != nil {
			return invalidf("task %d: %w", i, err)
		}
		if task.ScheduleID != nil {
			if err := resolveReference(scheduleIDs, task.ScheduleID); err != nil {
				return invalidf("task %d schedule: %w", i, err)
			}
		}
		if task.Date.IsZero() || task.CreatedAt.IsZero() || task.UpdatedAt.IsZero() {
			return invalidf("task %d: missing date", i)
		}
		if err := validateClocks(task.StartTime, task.EndTime); err != nil {
			return invalidf("task %d: %w", i, err)
		}
	}

	completionIDs := make(map[string]bool, len(f.Completions))
	for i := range f.Completions {
		completion := &f.Completions[i]
		if err := registerID(completionIDs, &completion.ID); err != nil {
			return invalidf("completion %d: %w", i, err)
		}
		if err := resolveReference(taskIDs, &completion.TaskID); err != nil {
			return invalidf("completion %d task: %w", i, err)
		}
		if completion.CompletedAt.IsZero() {
			return invalidf("completion %d: missing date", i)
		}
	}

	noteIDs := make(map[string]bool, len(f.Notes))
	for i := range f.Notes {
		note := &f.Notes[i]
		if err := registerID(noteIDs, &note.ID); err != nil {
			return invalidf("note %d: %w", i, err)
		}
		if strings.TrimSpace(note.Content) == "" {
			return invalidf("note %d: empty content", i)
		}
		if note.CreatedAt.IsZero() || note.UpdatedAt.IsZero() {
			return invalidf("note %d: missing date", i)
		}
	}
	return f.validateMarket()
}

// Names, units and amounts are checked by the constraints of their tables.
func (f *File) validateMarket() error {
	storeIDs := make(map[string]bool, len(f.Stores))
	for i := range f.Stores {
		store := &f.Stores[i]
		if err := registerID(storeIDs, &store.ID); err != nil {
			return invalidf("store %d: %w", i, err)
		}
		if store.CreatedAt.IsZero() || store.UpdatedAt.IsZero() {
			return invalidf("store %d: missing date", i)
		}
	}

	productIDs := make(map[string]bool, len(f.Products))
	for i := range f.Products {
		product := &f.Products[i]
		if err := registerID(productIDs, &product.ID); err != nil {
			return invalidf("product %d: %w", i, err)
		}
		if product.CreatedAt.IsZero() || product.UpdatedAt.IsZero() {
			return invalidf("product %d: missing date", i)
		}
	}

	ticketIDs := make(map[string]bool, len(f.Tickets))
	for i := range f.Tickets {
		ticket := &f.Tickets[i]
		if err := registerID(ticketIDs, &ticket.ID); err != nil {
			return invalidf("ticket %d: %w", i, err)
		}
		if err := resolveReference(storeIDs, &ticket.StoreID); err != nil {
			return invalidf("ticket %d store: %w", i, err)
		}
		if err := validateLayout(time.DateOnly, &ticket.Date); err != nil {
			return invalidf("ticket %d: %w", i, err)
		}
		if ticket.CreatedAt.IsZero() || ticket.UpdatedAt.IsZero() {
			return invalidf("ticket %d: missing date", i)
		}
		if len(ticket.Items) == 0 {
			return invalidf("ticket %d: no products", i)
		}
		for j := range ticket.Items {
			if err := resolveReference(productIDs, &ticket.Items[j].ProductID); err != nil {
				return invalidf("ticket %d product %d: %w", i, j, err)
			}
		}
	}

	listed := make(map[string]bool, len(f.ShoppingList))
	for i := range f.ShoppingList {
		item := &f.ShoppingList[i]
		if err := registerID(listed, &item.ProductID); err != nil {
			return invalidf("shopping list %d: %w", i, err)
		}
		if err := resolveReference(productIDs, &item.ProductID); err != nil {
			return invalidf("shopping list %d product: %w", i, err)
		}
		if item.CreatedAt.IsZero() {
			return invalidf("shopping list %d: missing date", i)
		}
	}
	return nil
}

// validateSchedule only rejects what would break the app. Values the regular API
// accepts must stay restorable, or one odd routine would void a whole backup.
func validateSchedule(schedule *db.BackupSchedule) error {
	if schedule.CreatedAt.IsZero() || schedule.UpdatedAt.IsZero() {
		return errors.New("missing date")
	}
	if err := validateClocks(schedule.StartTime, schedule.EndTime); err != nil {
		return err
	}
	for _, date := range []*string{schedule.StartDate, schedule.EndDate} {
		if err := validateLayout(time.DateOnly, date); err != nil {
			return err
		}
	}
	return sanitizeFrequencyConfig(schedule)
}

// sanitizeFrequencyConfig protects the hydration scheduler, which casts
// waterReminder to boolean in one query over every user's routines: a single
// bad value would stop the reminders for everyone.
func sanitizeFrequencyConfig(schedule *db.BackupSchedule) error {
	if len(schedule.FrequencyConfig) == 0 {
		schedule.FrequencyConfig = json.RawMessage(`{}`)
		return nil
	}
	var config map[string]json.RawMessage
	if err := json.Unmarshal(schedule.FrequencyConfig, &config); err != nil {
		return nil
	}
	reminder, ok := config["waterReminder"]
	if !ok {
		return nil
	}
	switch string(reminder) {
	case "true", "false", "null":
		return nil
	}
	delete(config, "waterReminder")
	sanitized, err := json.Marshal(config)
	schedule.FrequencyConfig = sanitized
	return err
}

func validateClocks(clocks ...*string) error {
	for _, clock := range clocks {
		if err := validateLayout(time.TimeOnly, clock); err != nil {
			return err
		}
	}
	return nil
}

func validateLayout(layout string, value *string) error {
	if value == nil {
		return nil
	}
	_, err := time.Parse(layout, *value)
	return err
}

func registerID(seen map[string]bool, id *string) error {
	if err := normalizeID(id); err != nil {
		return err
	}
	if seen[*id] {
		return fmt.Errorf("duplicate id %s", *id)
	}
	seen[*id] = true
	return nil
}

func resolveReference(known map[string]bool, id *string) error {
	if err := normalizeID(id); err != nil {
		return err
	}
	if !known[*id] {
		return fmt.Errorf("unknown reference %s", *id)
	}
	return nil
}

func normalizeID(id *string) error {
	parsed, err := uuid.Parse(*id)
	if err != nil {
		return err
	}
	*id = parsed.String()
	return nil
}
