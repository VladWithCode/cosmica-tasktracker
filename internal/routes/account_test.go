package routes

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/vladwithcode/tasktracker/internal/db"
)

func countRows(t *testing.T, query string, args ...any) int {
	t.Helper()
	conn, err := db.GetConn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Release()
	var count int
	if err := conn.QueryRow(context.Background(), query, args...).Scan(&count); err != nil {
		t.Fatal(err)
	}
	return count
}

func TestDeleteOwnAccount(t *testing.T) {
	router, google := setupDriveTest(t)
	leaving, leavingID := registerBackupUser(t, router, "leaving")
	friend, friendID := registerBackupUser(t, router, "friend")
	seedBackupAccount(t, router, leaving, leavingID)
	seedBackupAccount(t, router, friend, friendID)
	grantManage(t, router, leaving, friendID)
	grantManage(t, router, friend, leavingID)
	connectDrive(t, router, google, leaving)

	status, body, _, _ := performJSONPayload(router, http.MethodPost, "/api/v1/schedules", gin.H{
		"title": "Creada para otra persona", "frequency": "daily", "owner_user_id": friendID,
	}, []*http.Cookie{leaving})
	if status != http.StatusCreated {
		t.Fatalf("create for friend = %d %s", status, body)
	}
	friendBefore := decodeBackup(t, exportBackup(t, router, friend))

	remove := func(payload any, want int) []*http.Cookie {
		t.Helper()
		status, body, cookies, _ := performJSONPayload(router, http.MethodDelete, "/api/v1/profile", payload, []*http.Cookie{leaving})
		if status != want {
			t.Fatalf("delete with %v = %d %s, want %d", payload, status, body, want)
		}
		return cookies
	}
	remove(nil, http.StatusBadRequest)
	remove(gin.H{"password": "Wrong1234"}, http.StatusBadRequest)
	if countRows(t, `SELECT COUNT(*) FROM users WHERE id = $1`, leavingID) != 1 {
		t.Fatal("the account was deleted without its password")
	}

	cookies := remove(gin.H{"password": "Test1234"}, http.StatusOK)
	if cleared := findCookie(cookies, leaving.Name); cleared == nil || cleared.MaxAge >= 0 {
		t.Fatalf("session cookie not cleared: %v", cookies)
	}
	for _, reference := range []string{
		"schedule_tasks.user_id", "schedule_tasks.created_by", "tasks.user_id", "task_completions.user_id",
		"notes.user_id", "stores.user_id", "products.user_id", "tickets.user_id", "ticket_items.user_id",
		"shopping_list_items.user_id",
		"refresh_tokens.user_id", "push_subscriptions.user_id", "google_drive_connections.user_id",
		"task_access_grants.owner_user_id", "task_access_grants.grantee_user_id",
		"sharing_invitations.owner_user_id", "sharing_invitations.grantee_user_id", "users.id",
	} {
		table, column, _ := strings.Cut(reference, ".")
		if left := countRows(t, fmt.Sprintf(`SELECT COUNT(*) FROM %s WHERE %s = $1`, table, column), leavingID); left != 0 {
			t.Errorf("%d rows left in %s", left, reference)
		}
	}
	if len(google.revoked) != 1 {
		t.Fatalf("google access was not given back: %v", google.revoked)
	}
	if status, _, _, _ := performJSONPayload(router, http.MethodGet, "/api/v1/profile", nil, []*http.Cookie{leaving}); status != http.StatusUnauthorized {
		t.Fatalf("the old session still works: %d", status)
	}

	friendAfter := decodeBackup(t, exportBackup(t, router, friend))
	if len(friendAfter.Schedules) != len(friendBefore.Schedules) || len(friendAfter.Completions) != len(friendBefore.Completions) || len(friendAfter.Notes) != len(friendBefore.Notes) {
		t.Fatalf("the friend's data changed: %+v", friendAfter.BackupData)
	}
}

// Every table that points to an account must be covered by DeleteUser, on its
// own or through ON DELETE CASCADE.
func TestDeleteUserCoversEveryReference(t *testing.T) {
	setupAuthRouteTest(t)
	handled := []string{"schedule_tasks", "tasks", "task_completions"}
	if missing := countRows(t, `SELECT COUNT(*) FROM pg_constraint
		WHERE contype = 'f' AND confrelid = 'users'::regclass AND confdeltype <> 'c'
			AND conrelid::regclass::text <> ALL($1)`, handled); missing != 0 {
		t.Fatalf("%d references to users would block deleting an account", missing)
	}
}

func TestLastSuperAdminCannotDeleteItself(t *testing.T) {
	router := setupAuthRouteTest(t)
	if countRows(t, `SELECT COUNT(*) FROM users WHERE role = $1`, db.RoleSuperAdmin) > 0 {
		t.Skip("database has superadmins of its own")
	}
	session, userID := registerBackupUser(t, router, "lastadmin")
	execBackupSQL(t, `UPDATE users SET role = $2 WHERE id = $1`, userID, db.RoleSuperAdmin)
	status, body, _, _ := performJSONPayload(router, http.MethodDelete, "/api/v1/profile", gin.H{"password": "Test1234"}, []*http.Cookie{session})
	if status != http.StatusConflict {
		t.Fatalf("status = %d %s", status, body)
	}
}
