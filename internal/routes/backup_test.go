package routes

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/vladwithcode/tasktracker/internal/backup"
	"github.com/vladwithcode/tasktracker/internal/db"
)

type backupRestoreResponse struct {
	Data struct {
		Result db.BackupRestoreResult `json:"result"`
	} `json:"data"`
	Error string `json:"error"`
}

func registerBackupUser(t *testing.T, router *gin.Engine, label string) (*http.Cookie, string) {
	t.Helper()
	username := fmt.Sprintf("backup_%s_%d", label, time.Now().UnixNano()%1_000_000_000)
	t.Cleanup(func() {
		execBackupSQL(t, `DELETE FROM notes WHERE user_id IN (SELECT id FROM users WHERE username = $1)`, username)
		cleanupTaskRouteUser(t, username)
	})
	cookie := registerNotesUser(t, router, username)

	conn, err := db.GetConn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	var userID string
	if err := conn.QueryRow(context.Background(), `SELECT id FROM users WHERE username = $1`, username).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	return cookie, userID
}

func execBackupSQL(t *testing.T, query string, args ...any) {
	t.Helper()
	conn, err := db.GetConn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	if _, err := conn.Exec(context.Background(), query, args...); err != nil {
		t.Fatalf("%s: %v", query, err)
	}
}

func requestBackup(router *gin.Engine, method string, path string, body []byte, cookie *http.Cookie) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, bytes.NewReader(body))
	if cookie != nil {
		req.AddCookie(cookie)
	}
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, req)
	return recorder
}

func exportBackup(t *testing.T, router *gin.Engine, cookie *http.Cookie) []byte {
	t.Helper()
	response := requestBackup(router, http.MethodGet, "/api/v1/backup/export", nil, cookie)
	if response.Code != http.StatusOK {
		t.Fatalf("export status = %d body = %s", response.Code, response.Body)
	}
	if disposition := response.Header().Get("Content-Disposition"); !strings.Contains(disposition, ".json.gz") {
		t.Fatalf("content disposition = %q", disposition)
	}
	return response.Body.Bytes()
}

func decodeBackup(t *testing.T, content []byte) *backup.File {
	t.Helper()
	file, err := backup.Decode(bytes.NewReader(content))
	if err != nil {
		t.Fatalf("decode backup: %v", err)
	}
	return file
}

func sendBackup(t *testing.T, router *gin.Engine, action string, content []byte, cookie *http.Cookie) db.BackupRestoreResult {
	t.Helper()
	response := requestBackup(router, http.MethodPost, "/api/v1/backup/"+action, content, cookie)
	if response.Code != http.StatusOK {
		t.Fatalf("%s status = %d body = %s", action, response.Code, response.Body)
	}
	var decoded backupRestoreResponse
	if err := json.Unmarshal(response.Body.Bytes(), &decoded); err != nil {
		t.Fatal(err)
	}
	return decoded.Data.Result
}

// seedBackupAccount creates a daily routine with three past days (two of them
// completed), a paused weekly routine, two notes, and two tickets of one store
// with two products, one of them on the shopping list.
func seedBackupAccount(t *testing.T, router *gin.Engine, cookie *http.Cookie, userID string) {
	t.Helper()
	daily := createRouteSchedule(t, router, cookie, "Backup daily", "09:00", "10:30").Data.Schedule.ID

	status, body, _, _ := performJSONPayload(router, http.MethodPost, "/api/v1/schedules", map[string]any{
		"title": "Backup weekly", "description": "Con descripción", "category": "salud",
		"frequency": "weekly", "repeating": true, "repeatFrequency": "weekly", "repeatWeekdays": []int{1, 3},
		"target_count": 8, "start_date": "2026-01-05", "end_date": "2027-01-05",
		"frequency_config": map[string]any{"waterReminder": true},
	}, []*http.Cookie{cookie})
	if status != http.StatusCreated {
		t.Fatalf("create weekly status = %d body = %s", status, body)
	}
	var weekly routeScheduleResponse
	if err := json.Unmarshal([]byte(body), &weekly); err != nil {
		t.Fatal(err)
	}
	execBackupSQL(t, `UPDATE schedule_tasks SET status = 'paused', status_level = 'paused' WHERE id = $1`, weekly.Data.Schedule.ID)

	for daysAgo, taskStatus := range map[int]string{1: "completed", 2: "completed", 3: "skipped"} {
		execBackupSQL(t, `INSERT INTO tasks (user_id, schedule_task_id, date, status, status_level, completed_at, notes)
			VALUES ($1, $2, now() - make_interval(days => $3), $4::text, $4::text::task_status,
				CASE WHEN $4::text = 'completed' THEN now() - make_interval(days => $3) END, 'apunte')`,
			userID, daily, daysAgo, taskStatus)
	}
	execBackupSQL(t, `UPDATE tasks SET start_time = '07:15', end_time = '08:00', duration_minutes = 45,
			priority_level = 'urgent', is_required = true, category = 'solo hoy'
		WHERE user_id = $1 AND status_level = 'skipped'`, userID)
	execBackupSQL(t, `UPDATE tasks SET status = 'dismissed', status_level = 'dismissed' WHERE user_id = $1 AND status_level = 'skipped'`, userID)
	execBackupSQL(t, `INSERT INTO task_completions (task_id, user_id, completed_at, count)
		SELECT id, user_id, completed_at, 1 FROM tasks WHERE user_id = $1 AND status_level = 'completed'`, userID)
	execBackupSQL(t, `INSERT INTO notes (user_id, title, content, created_at, updated_at) VALUES
		($1, 'Con título', 'Primera nota', now() - interval '10 days', now() - interval '9 days'),
		($1, '', 'Segunda nota', now() - interval '5 days', now() - interval '5 days')`, userID)

	saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Walmart", "2026-11-02",
		newItem("Leche Lala", "ml", 2, 1500, 7800), newItem("Jitomate", "g", 1, 1340, 4409)))
	check := ticketPayload("Walmart", "2026-12-03", newItem("Leche Lala", "ml", 1, 1000, 2650))
	check["kind"] = "price_check"
	saveTicket(t, router, cookie, uuid.NewString(), check)
	requestMarket(t, router, cookie, http.MethodPost, "list", listItem("Leche Lala", "ml", 3, 1000), http.StatusOK)
	execBackupSQL(t, `UPDATE shopping_list_items SET checked = TRUE WHERE user_id = $1`, userID)
}

func backupMetrics(t *testing.T, router *gin.Engine, cookie *http.Cookie) string {
	t.Helper()
	path := fmt.Sprintf("/api/v1/tasks/metrics?from=%s&to=%s",
		time.Now().AddDate(0, 0, -20).Format("2006-01-02"), time.Now().Format("2006-01-02"))
	response := requestBackup(router, http.MethodGet, path, nil, cookie)
	if response.Code != http.StatusOK {
		t.Fatalf("metrics status = %d body = %s", response.Code, response.Body)
	}
	return response.Body.String()
}

// withoutBackupIDs replaces IDs by position, so copies in two accounts compare equal.
func withoutBackupIDs(data db.BackupData) db.BackupData {
	names := map[string]string{}
	rename := func(kind string, index int, id *string) {
		names[*id] = fmt.Sprintf("%s-%d", kind, index)
		*id = names[*id]
	}
	for i := range data.Schedules {
		rename("schedule", i, &data.Schedules[i].ID)
	}
	for i := range data.Tasks {
		rename("task", i, &data.Tasks[i].ID)
		if data.Tasks[i].ScheduleID != nil {
			name := names[*data.Tasks[i].ScheduleID]
			data.Tasks[i].ScheduleID = &name
		}
	}
	for i := range data.Completions {
		rename("completion", i, &data.Completions[i].ID)
		data.Completions[i].TaskID = names[data.Completions[i].TaskID]
	}
	for i := range data.Notes {
		rename("note", i, &data.Notes[i].ID)
	}
	for i := range data.Stores {
		rename("store", i, &data.Stores[i].ID)
	}
	sort.Slice(data.Products, func(i, j int) bool { return data.Products[i].Name < data.Products[j].Name })
	for i := range data.Products {
		rename("product", i, &data.Products[i].ID)
	}
	for i := range data.Tickets {
		ticket := &data.Tickets[i]
		rename("ticket", i, &ticket.ID)
		ticket.StoreID = names[ticket.StoreID]
		for j := range ticket.Items {
			ticket.Items[j].ProductID = names[ticket.Items[j].ProductID]
		}
	}
	for i := range data.ShoppingList {
		data.ShoppingList[i].ProductID = names[data.ShoppingList[i].ProductID]
	}
	return data
}

func TestBackupMovesEverythingToAnotherAccount(t *testing.T) {
	router := setupAuthRouteTest(t)
	source, sourceID := registerBackupUser(t, router, "source")
	target, _ := registerBackupUser(t, router, "target")
	seedBackupAccount(t, router, source, sourceID)

	content := exportBackup(t, router, source)
	want := db.BackupRestoreResult{
		Schedules: db.BackupCount{New: 2}, Tasks: db.BackupCount{New: 3},
		Completions: db.BackupCount{New: 2}, Notes: db.BackupCount{New: 2},
		Stores: db.BackupCount{New: 1}, Products: db.BackupCount{New: 2}, Tickets: db.BackupCount{New: 2},
		ShoppingList: db.BackupCount{New: 1},
	}

	if got := sendBackup(t, router, "preview", content, target); got != want {
		t.Fatalf("preview = %+v, want %+v", got, want)
	}
	if after := decodeBackup(t, exportBackup(t, router, target)); !after.IsEmpty() {
		t.Fatalf("preview saved data: %+v", after.BackupData)
	}

	if got := sendBackup(t, router, "restore", content, target); got != want {
		t.Fatalf("restore = %+v, want %+v", got, want)
	}
	original := decodeBackup(t, content)
	if edited := original.Tasks[0]; edited.StartTime == nil || *edited.StartTime != "07:15:00" || edited.Category == nil || edited.IsRequired == nil {
		t.Fatalf("export lost the changes made to a single day: %+v", edited)
	}
	restored := decodeBackup(t, exportBackup(t, router, target))
	if restored.Schedules[0].ID == original.Schedules[0].ID {
		t.Fatalf("restored routine reuses an id owned by another account")
	}
	if got, expected := withoutBackupIDs(restored.BackupData), withoutBackupIDs(original.BackupData); !reflect.DeepEqual(got, expected) {
		t.Fatalf("restored data differs\n got: %+v\nwant: %+v", got, expected)
	}
	if got, expected := backupMetrics(t, router, target), backupMetrics(t, router, source); got != expected {
		t.Fatalf("metrics differ\n got: %s\nwant: %s", got, expected)
	}

	again := db.BackupRestoreResult{
		Schedules: db.BackupCount{Existing: 2}, Tasks: db.BackupCount{Existing: 3},
		Completions: db.BackupCount{Existing: 2}, Notes: db.BackupCount{Existing: 2},
		Stores: db.BackupCount{Existing: 1}, Products: db.BackupCount{Existing: 2}, Tickets: db.BackupCount{Existing: 2},
		ShoppingList: db.BackupCount{Existing: 1},
	}
	if got := sendBackup(t, router, "restore", content, target); got != again {
		t.Fatalf("second restore = %+v, want %+v", got, again)
	}
	if after := decodeBackup(t, exportBackup(t, router, source)); !reflect.DeepEqual(after.BackupData, decodeBackup(t, content).BackupData) {
		t.Fatalf("source account changed")
	}
}

func TestBackupRestoreKeepsCurrentDataAndAddsMissing(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, userID := registerBackupUser(t, router, "merge")
	seedBackupAccount(t, router, cookie, userID)
	content := exportBackup(t, router, cookie)

	execBackupSQL(t, `DELETE FROM notes WHERE user_id = $1 AND content = 'Primera nota'`, userID)
	execBackupSQL(t, `UPDATE notes SET content = 'Editada' WHERE user_id = $1`, userID)
	execBackupSQL(t, `INSERT INTO notes (user_id, content) VALUES ($1, 'Posterior')`, userID)

	result := sendBackup(t, router, "restore", content, cookie)
	if result.Notes != (db.BackupCount{New: 1, Existing: 1}) || result.Schedules.New+result.Tasks.New+result.Completions.New != 0 {
		t.Fatalf("result = %+v", result)
	}
	var contents []string
	for _, note := range decodeBackup(t, exportBackup(t, router, cookie)).Notes {
		contents = append(contents, note.Content)
	}
	if want := []string{"Primera nota", "Editada", "Posterior"}; !reflect.DeepEqual(contents, want) {
		t.Fatalf("notes = %v, want %v", contents, want)
	}
}

func TestBackupRestoreReusesTaskGeneratedForSameDay(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, userID := registerBackupUser(t, router, "sameday")
	schedule := createRouteSchedule(t, router, cookie, "Same day", "09:00", "10:00").Data.Schedule.ID
	original := findTaskBySchedule(t, getRouteTodayTasks(t, router, cookie).Data.Tasks, schedule)
	content := exportBackup(t, router, cookie)

	execBackupSQL(t, `DELETE FROM tasks WHERE id = $1 AND user_id = $2`, original.ID, userID)
	regenerated := findTaskBySchedule(t, getRouteTodayTasks(t, router, cookie).Data.Tasks, schedule)
	if regenerated.ID == original.ID {
		t.Fatalf("expected a new task")
	}

	file := decodeBackup(t, content)
	file.Completions = append(file.Completions, db.BackupCompletion{
		ID: "9b1f0a52-7a55-4b5e-9a35-" + fmt.Sprintf("%012d", time.Now().UnixNano()%1_000_000_000_000), TaskID: original.ID, CompletedAt: time.Now(), Count: 1,
	})
	var edited bytes.Buffer
	if err := backup.Encode(&edited, file); err != nil {
		t.Fatal(err)
	}

	result := sendBackup(t, router, "restore", edited.Bytes(), cookie)
	if result.Tasks != (db.BackupCount{Existing: 1}) || result.Completions != (db.BackupCount{New: 1}) {
		t.Fatalf("result = %+v", result)
	}
	after := decodeBackup(t, exportBackup(t, router, cookie))
	if len(after.Tasks) != 1 || after.Tasks[0].ID != regenerated.ID || after.Completions[0].TaskID != regenerated.ID {
		t.Fatalf("unexpected tasks %+v completions %+v", after.Tasks, after.Completions)
	}
}

func TestBackupRejectsBadUploads(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, userID := registerBackupUser(t, router, "invalid")
	seedBackupAccount(t, router, cookie, userID)

	badStatus := decodeBackup(t, exportBackup(t, router, cookie))
	badStatus.Notes = append(badStatus.Notes, db.BackupNote{
		ID: "7d3c1f7e-4b0a-4c57-8a53-0f4f5b1f0a01", Content: "No debe quedar", CreatedAt: time.Now(), UpdatedAt: time.Now(),
	})
	badStatus.Tasks = append(badStatus.Tasks, db.BackupTask{
		ID: "7d3c1f7e-4b0a-4c57-8a53-0f4f5b1f0a02", Status: "banana", Date: time.Now(), CreatedAt: time.Now(), UpdatedAt: time.Now(),
	})
	var rejectedByDB bytes.Buffer
	if err := backup.Encode(&rejectedByDB, badStatus); err != nil {
		t.Fatal(err)
	}

	cases := map[string]struct {
		body   []byte
		status int
		code   string
	}{
		"not a backup":   {[]byte("hola"), http.StatusUnprocessableEntity, "backup_invalid"},
		"newer version":  {[]byte(`{"app":"cosmica-tasktracker","schema_version":99}`), http.StatusUnprocessableEntity, "backup_version_unsupported"},
		"unknown status": {rejectedByDB.Bytes(), http.StatusUnprocessableEntity, "backup_invalid"},
		"too many bytes": {bytes.Repeat([]byte(" "), backup.MaxUploadBytes+1), http.StatusRequestEntityTooLarge, "backup_too_large"},
	}
	for name, test := range cases {
		response := requestBackup(router, http.MethodPost, "/api/v1/backup/restore", test.body, cookie)
		if response.Code != test.status || !strings.Contains(response.Body.String(), `"error":"`+test.code+`"`) {
			t.Fatalf("%s: status = %d body = %s", name, response.Code, response.Body)
		}
	}
	if after := decodeBackup(t, exportBackup(t, router, cookie)); len(after.Notes) != 2 || len(after.Tasks) != 3 {
		t.Fatalf("rejected backup left data behind: %+v", after.BackupData)
	}

	if response := requestBackup(router, http.MethodGet, "/api/v1/backup/export", nil, nil); response.Code != http.StatusUnauthorized {
		t.Fatalf("export without session = %d", response.Code)
	}
}

// A column added to these tables is lost on restore until the backup knows it.
// Add it to internal/db/backup.go, or list it here when it must stay out.
func TestBackupKnowsEveryColumn(t *testing.T) {
	setupAuthRouteTest(t)
	tables := map[string]struct {
		row      any
		notSaved []string
		renamed  map[string]string
	}{
		"schedule_tasks": {
			row:      db.BackupSchedule{},
			notSaved: []string{"user_id", "created_by", "search_vector", "duration", "required"},
			renamed: map[string]string{
				"schedule_start_time": "start_time", "schedule_end_time": "end_time",
				"status_level": "status", "priority_level": "priority",
			},
		},
		"tasks": {
			row:      db.BackupTask{},
			notSaved: []string{"user_id"},
			renamed: map[string]string{
				"schedule_task_id": "schedule_id", "status_level": "status", "priority_level": "priority",
			},
		},
		"task_completions":    {row: db.BackupCompletion{}, notSaved: []string{"user_id"}},
		"notes":               {row: db.BackupNote{}, notSaved: []string{"user_id"}},
		"stores":              {row: db.BackupStore{}, notSaved: []string{"user_id"}},
		"products":            {row: db.BackupProduct{}, notSaved: []string{"user_id"}},
		"tickets":             {row: db.BackupTicket{}, notSaved: []string{"user_id"}},
		"ticket_items":        {row: db.BackupTicketItem{}, notSaved: []string{"user_id", "ticket_id", "position"}},
		"shopping_list_items": {row: db.BackupShoppingItem{}, notSaved: []string{"user_id"}},
	}

	conn, err := db.GetConn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	for table, expected := range tables {
		known := map[string]bool{}
		for _, column := range expected.notSaved {
			known[column] = true
		}
		rowType := reflect.TypeOf(expected.row)
		for i := range rowType.NumField() {
			known[rowType.Field(i).Tag.Get("db")] = true
		}

		rows, err := conn.Query(context.Background(), `SELECT column_name FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = $1`, table)
		if err != nil {
			t.Fatal(err)
		}
		columns, err := pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			t.Fatal(err)
		}
		if len(columns) == 0 {
			t.Fatalf("table %s not found", table)
		}
		for _, column := range columns {
			name := column
			if renamed, ok := expected.renamed[column]; ok {
				name = renamed
			}
			if !known[name] {
				t.Errorf("%s.%s is missing from the backup", table, column)
			}
		}
	}
}
