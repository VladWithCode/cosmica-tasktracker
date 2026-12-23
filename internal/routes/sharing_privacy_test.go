package routes

import (
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func grantManage(t *testing.T, router *gin.Engine, owner *http.Cookie, granteeID string) string {
	t.Helper()
	status, body, _, _ := performJSONPayload(router, http.MethodPost, "/api/v1/sharing/grants",
		gin.H{"grantee_user_id": granteeID, "access_level": "manage"}, []*http.Cookie{owner})
	if status != http.StatusCreated {
		t.Fatalf("grant = %d %s", status, body)
	}
	return body
}

func TestSharingNeverSendsEmails(t *testing.T) {
	router := setupAuthRouteTest(t)
	searcher, _ := registerBackupUser(t, router, "searcher")
	_, foundID := registerBackupUser(t, router, "found")
	email := "private." + foundID + "@example.com"
	execBackupSQL(t, `UPDATE users SET email = $2 WHERE id = $1`, foundID, email)

	search := func(query string) string {
		t.Helper()
		status, body, _, _ := performJSONPayload(router, http.MethodGet, "/api/v1/sharing/users/search?q="+url.QueryEscape(query), nil, []*http.Cookie{searcher})
		if status != http.StatusOK {
			t.Fatalf("search = %d %s", status, body)
		}
		return body
	}
	if body := search(strings.TrimSuffix(email, ".com")); strings.Contains(body, foundID) {
		t.Fatalf("part of an email finds its owner: %s", body)
	}
	exact := search(strings.ToUpper(email))
	if !strings.Contains(exact, foundID) {
		t.Fatalf("the whole email finds nobody: %s", exact)
	}

	grant := grantManage(t, router, searcher, foundID)
	_, grants, _, _ := performJSONPayload(router, http.MethodGet, "/api/v1/sharing/grants", nil, []*http.Cookie{searcher})
	if !strings.Contains(grants, foundID) {
		t.Fatalf("grants = %s", grants)
	}
	for name, body := range map[string]string{"search": exact, "new grant": grant, "grants": grants} {
		if strings.Contains(body, "email") || strings.Contains(body, "@example.com") {
			t.Errorf("%s sends an email: %s", name, body)
		}
	}
}
