package routes

import (
	"context"
	"net/http"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/drive"
)

// setupDriveSchedule connects an account with data. The scheduler works on every
// connection in the database, so the test is skipped where real ones exist: the
// fake Google would make them look lost.
func setupDriveSchedule(t *testing.T, label string) (*gin.Engine, *fakeGoogle, *http.Cookie, string) {
	t.Helper()
	router, google := setupDriveTest(t)

	conn, err := db.GetConn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	var existing int
	if err := conn.QueryRow(context.Background(), `SELECT COUNT(*) FROM google_drive_connections`).Scan(&existing); err != nil {
		t.Fatal(err)
	}
	if existing > 0 {
		t.Skipf("database has %d drive connections of its own", existing)
	}

	session, userID := registerBackupUser(t, router, label)
	seedBackupAccount(t, router, session, userID)
	connectDrive(t, router, google, session)
	return router, google, session, userID
}

func runDueBackups() []string {
	alerts := []string{}
	drive.RunDueBackups(context.Background(), func(_ context.Context, _ string, problem string) {
		alerts = append(alerts, problem)
	})
	return alerts
}

func makeDriveBackupDue(t *testing.T, userID string) {
	t.Helper()
	execBackupSQL(t, `UPDATE google_drive_connections SET next_backup_at = now() - interval '1 minute' WHERE user_id = $1`, userID)
}

func expectNextBackup(t *testing.T, status drive.Status, wait time.Duration) {
	t.Helper()
	if status.NextBackupAt == nil {
		t.Fatalf("no backup is planned: %+v", status)
	}
	if difference := time.Until(*status.NextBackupAt) - wait; difference.Abs() > time.Minute {
		t.Fatalf("next backup in %s, want %s", time.Until(*status.NextBackupAt), wait)
	}
}

func TestDriveWeeklyBackup(t *testing.T) {
	router, google, session, userID := setupDriveSchedule(t, "weekly")

	var workers sync.WaitGroup
	for range 3 {
		workers.Add(1)
		go func() {
			defer workers.Done()
			runDueBackups()
		}()
	}
	workers.Wait()
	if got := google.visibleBackups(); got != 1 {
		t.Fatalf("three servers made %d backups, want 1", got)
	}
	status := driveStatus(t, router, session)
	if !status.AutoBackup || status.LastBackupAt == nil {
		t.Fatalf("status = %+v", status)
	}
	expectNextBackup(t, status, 7*24*time.Hour)

	driveRequest(t, router, http.MethodPut, "/settings", gin.H{}, http.StatusBadRequest, nil, session)
	driveRequest(t, router, http.MethodPut, "/settings", gin.H{"auto_backup": false}, http.StatusOK, nil, session)
	if status := driveStatus(t, router, session); status.AutoBackup || status.NextBackupAt != nil {
		t.Fatalf("status when off = %+v", status)
	}
	makeDriveBackupDue(t, userID)
	runDueBackups()
	if got := google.visibleBackups(); got != 1 {
		t.Fatalf("made a backup while it was off")
	}

	driveRequest(t, router, http.MethodPut, "/settings", gin.H{"auto_backup": true}, http.StatusOK, nil, session)
	expectNextBackup(t, driveStatus(t, router, session), 7*24*time.Hour)
	makeDriveBackupDue(t, userID)
	runDueBackups()
	if got := google.visibleBackups(); got != 2 {
		t.Fatalf("got %d backups after turning it on, want 2", got)
	}
}

func TestDriveWeeklyBackupSkipsEmptyAccounts(t *testing.T) {
	router, google, session, userID := setupDriveSchedule(t, "weeklyempty")
	runDueBackups()
	makeDriveBackupDue(t, userID)
	empty, _ := registerBackupUser(t, router, "weeklynew")
	connectDrive(t, router, google, empty)

	if alerts := runDueBackups(); len(alerts) != 0 {
		t.Fatalf("alerts = %v", alerts)
	}
	if got := google.visibleBackups(); got != 2 {
		t.Fatalf("got %d backups, want 2 of the account with data", got)
	}
	status := driveStatus(t, router, empty)
	if status.LastBackupAt != nil {
		t.Fatalf("status = %+v", status)
	}
	expectNextBackup(t, status, 24*time.Hour)
	expectNextBackup(t, driveStatus(t, router, session), 7*24*time.Hour)
}

func TestDriveWeeklyBackupAlertsOnce(t *testing.T) {
	router, google, session, userID := setupDriveSchedule(t, "weeklyfail")
	attempt := func(want ...string) {
		t.Helper()
		makeDriveBackupDue(t, userID)
		if got := runDueBackups(); !slices.Equal(got, want) {
			t.Fatalf("alerts = %v, want %v", got, want)
		}
	}

	google.full = true
	attempt(drive.ProblemDriveFull)
	status := driveStatus(t, router, session)
	if status.Problem == nil || *status.Problem != drive.ProblemDriveFull {
		t.Fatalf("problem = %v", status.Problem)
	}
	expectNextBackup(t, status, 6*time.Hour)
	attempt()

	google.full = false
	attempt()
	if status := driveStatus(t, router, session); status.Problem != nil {
		t.Fatalf("the problem stays after a good backup: %v", *status.Problem)
	}

	google.down = true
	attempt()
	attempt()
	attempt(drive.ProblemUnavailable)
	attempt()
	google.down = false

	google.lost = true
	attempt(drive.ProblemAccessLost)
	attempt()
	if status := driveStatus(t, router, session); !status.NeedsReconnect || status.NextBackupAt != nil {
		t.Fatalf("status = %+v", status)
	}
}
