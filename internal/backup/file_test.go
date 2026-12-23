package backup

import (
	"bytes"
	"compress/gzip"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/vladwithcode/tasktracker/internal/db"
)

const (
	scheduleID   = "11111111-1111-4111-8111-111111111111"
	taskID       = "22222222-2222-4222-8222-222222222222"
	completionID = "33333333-3333-4333-8333-333333333333"
	noteID       = "44444444-4444-4444-8444-444444444444"
	storeID      = "66666666-6666-4666-8666-666666666666"
	productID    = "77777777-7777-4777-8777-777777777777"
	ticketID     = "88888888-8888-4888-8888-888888888888"
)

func validFile() *File {
	now := time.Date(2026, 12, 22, 10, 0, 0, 0, time.UTC)
	schedule := scheduleID
	return NewFile(&db.BackupData{
		Schedules: []db.BackupSchedule{{
			ID: scheduleID, Title: "Leer", Frequency: "daily", Status: "active", Priority: "medium",
			FrequencyConfig: json.RawMessage(`{"waterReminder":true}`), CreatedAt: now, UpdatedAt: now,
		}},
		Tasks: []db.BackupTask{{
			ID: taskID, ScheduleID: &schedule, Status: "completed", Date: now, CreatedAt: now, UpdatedAt: now,
		}},
		Completions: []db.BackupCompletion{{ID: completionID, TaskID: taskID, CompletedAt: now}},
		Notes:       []db.BackupNote{{ID: noteID, Content: "Nota", CreatedAt: now, UpdatedAt: now}},
		Stores:      []db.BackupStore{{ID: storeID, Name: "Walmart", CreatedAt: now, UpdatedAt: now}},
		Products:    []db.BackupProduct{{ID: productID, Name: "Leche", Unit: "ml", CreatedAt: now, UpdatedAt: now}},
		Tickets: []db.BackupTicket{{
			ID: ticketID, StoreID: storeID, Kind: "purchase", Date: "2026-12-22", CreatedAt: now, UpdatedAt: now,
			Items: []db.BackupTicketItem{{ProductID: productID, Packages: 1, Size: 1000, TotalCents: 2650}},
		}},
		ShoppingList: []db.BackupShoppingItem{{ProductID: productID, Packages: 1, Size: 1000, CreatedAt: now}},
	}, now)
}

func encode(t *testing.T, file *File) []byte {
	t.Helper()
	var content bytes.Buffer
	if err := Encode(&content, file); err != nil {
		t.Fatalf("encode: %v", err)
	}
	return content.Bytes()
}

func TestDecodeAcceptsGzipAndPlainJSON(t *testing.T) {
	plain, err := json.Marshal(validFile())
	if err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string][]byte{"gzip": encode(t, validFile()), "plain": plain} {
		file, err := Decode(bytes.NewReader(content))
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		if len(file.Schedules) != 1 || len(file.Tasks) != 1 || len(file.Completions) != 1 || len(file.Notes) != 1 {
			t.Fatalf("%s: unexpected contents %+v", name, file.BackupData)
		}
	}
}

func TestDecodeRejectsInvalidFiles(t *testing.T) {
	infinity := "infinity"
	missing := "55555555-5555-4555-8555-555555555555"
	cases := map[string]struct {
		change func(*File)
		want   error
	}{
		"other app":           {func(f *File) { f.App = "other" }, ErrInvalidFile},
		"no version":          {func(f *File) { f.SchemaVersion = 0 }, ErrInvalidFile},
		"newer version":       {func(f *File) { f.SchemaVersion = SchemaVersion + 1 }, ErrUnsupportedVersion},
		"bad id":              {func(f *File) { f.Notes[0].ID = "x" }, ErrInvalidFile},
		"duplicate id":        {func(f *File) { f.Notes = append(f.Notes, f.Notes[0]) }, ErrInvalidFile},
		"unknown schedule":    {func(f *File) { f.Tasks[0].ScheduleID = &missing }, ErrInvalidFile},
		"unknown task":        {func(f *File) { f.Completions[0].TaskID = missing }, ErrInvalidFile},
		"infinite start date": {func(f *File) { f.Schedules[0].StartDate = &infinity }, ErrInvalidFile},
		"unknown store":       {func(f *File) { f.Tickets[0].StoreID = missing }, ErrInvalidFile},
		"unknown product":     {func(f *File) { f.Tickets[0].Items[0].ProductID = missing }, ErrInvalidFile},
		"empty ticket":        {func(f *File) { f.Tickets[0].Items = nil }, ErrInvalidFile},
		"unknown list item":   {func(f *File) { f.ShoppingList[0].ProductID = missing }, ErrInvalidFile},
		"repeated list item":  {func(f *File) { f.ShoppingList = append(f.ShoppingList, f.ShoppingList[0]) }, ErrInvalidFile},
		"infinite ticket day": {func(f *File) { f.Tickets[0].Date = infinity }, ErrInvalidFile},
		"missing task date":   {func(f *File) { f.Tasks[0].Date = time.Time{} }, ErrInvalidFile},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			file := validFile()
			test.change(file)
			if _, err := Decode(bytes.NewReader(encode(t, file))); !errors.Is(err, test.want) {
				t.Fatalf("error = %v, want %v", err, test.want)
			}
		})
	}

	for name, content := range map[string]string{"empty": "", "text": "hola", "truncated gzip": "\x1f\x8b\x08"} {
		if _, err := Decode(strings.NewReader(content)); !errors.Is(err, ErrInvalidFile) {
			t.Fatalf("%s: error = %v, want %v", name, err, ErrInvalidFile)
		}
	}
}

func TestDecodeAcceptsVersionOne(t *testing.T) {
	content := `{"app":"cosmica-tasktracker","schema_version":1,"exported_at":"2026-12-22T10:00:00Z",
		"schedules":[],"tasks":[],"completions":[],"notes":[]}`
	file, err := Decode(strings.NewReader(content))
	if err != nil {
		t.Fatal(err)
	}
	if !file.IsEmpty() {
		t.Fatalf("unexpected contents %+v", file.BackupData)
	}
}

func TestDecodeAcceptsNotesWithoutTitle(t *testing.T) {
	content := `{"app":"cosmica-tasktracker","schema_version":2,"exported_at":"2026-12-22T10:00:00Z",
		"notes":[{"id":"` + noteID + `","content":"Nota","created_at":"2026-12-22T10:00:00Z","updated_at":"2026-12-22T10:00:00Z"}]}`
	file, err := Decode(strings.NewReader(content))
	if err != nil {
		t.Fatal(err)
	}
	if len(file.Notes) != 1 || file.Notes[0].Title != "" || file.Notes[0].Content != "Nota" {
		t.Fatalf("notes = %+v", file.Notes)
	}
}

func TestDecodeLimitsDecompressedSize(t *testing.T) {
	var content bytes.Buffer
	compressed := gzip.NewWriter(&content)
	chunk := bytes.Repeat([]byte(" "), 1<<20)
	for written := 0; written <= maxContentBytes; written += len(chunk) {
		if _, err := compressed.Write(chunk); err != nil {
			t.Fatal(err)
		}
	}
	if err := compressed.Close(); err != nil {
		t.Fatal(err)
	}
	if content.Len() > MaxUploadBytes {
		t.Fatalf("fixture should pass the upload limit, got %d bytes", content.Len())
	}
	if _, err := Decode(&content); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("error = %v, want %v", err, ErrTooLarge)
	}
}

func TestDecodeDropsNonBooleanWaterReminder(t *testing.T) {
	file := validFile()
	file.Schedules[0].FrequencyConfig = json.RawMessage(`{"waterReminder":"banana","glass":250}`)
	decoded, err := Decode(bytes.NewReader(encode(t, file)))
	if err != nil {
		t.Fatal(err)
	}
	if got := string(decoded.Schedules[0].FrequencyConfig); got != `{"glass":250}` {
		t.Fatalf("frequency config = %s", got)
	}
}
