package routes

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/db"
)

const charactersPath = "/api/v1/admin/characters"

func TestCharacterModelAssignment(t *testing.T) {
	router := setupAuthRouteTest(t)
	player := registerCharacterUser(t, router, "charplayer", db.RoleUser)
	other := registerCharacterUser(t, router, "charother", db.RoleUser)
	superadmin := registerCharacterUser(t, router, "charsuper", db.RoleSuperAdmin)

	if got := getOwnModel(router, player.cookie, ""); got.Code != http.StatusNoContent {
		t.Fatalf("expected 204 without a model, got %d", got.Code)
	}

	first := testGLB("first")
	if got := putModel(router, superadmin.cookie, player.id, `C:\models\héroe.glb`, first); got.Code != http.StatusOK {
		t.Fatalf("assign status = %d body = %s", got.Code, got.Body)
	}
	got := getOwnModel(router, player.cookie, "")
	if got.Code != http.StatusOK || !bytes.Equal(got.Body.Bytes(), first) {
		t.Fatalf("expected the assigned model, got status %d and %d bytes", got.Code, got.Body.Len())
	}
	if contentType := got.Header().Get("Content-Type"); contentType != "model/gltf-binary" {
		t.Fatalf("unexpected content type %q", contentType)
	}
	if got := getOwnModel(router, other.cookie, ""); got.Code != http.StatusNoContent {
		t.Fatalf("another account must keep the default character, got %d", got.Code)
	}

	etag := got.Header().Get("ETag")
	if got := getOwnModel(router, player.cookie, etag); got.Code != http.StatusNotModified || got.Body.Len() != 0 {
		t.Fatalf("expected 304 for a known model, got %d", got.Code)
	}

	account := findCharacterAccount(t, router, superadmin.cookie, player.id)
	if account.Model == nil || account.Model.SizeBytes != len(first) {
		t.Fatalf("expected the model in the account list, got %+v", account.Model)
	}

	second := testGLB("second model")
	if got := putModel(router, superadmin.cookie, player.id, "second.glb", second); got.Code != http.StatusOK {
		t.Fatalf("replace status = %d body = %s", got.Code, got.Body)
	}
	if got := getOwnModel(router, player.cookie, etag); got.Code != http.StatusOK || !bytes.Equal(got.Body.Bytes(), second) {
		t.Fatalf("expected the new model for an old ETag, got %d", got.Code)
	}

	remove := func() int {
		status, _, _, _ := performJSON(router, http.MethodDelete, charactersPath+"/"+player.id, nil, []*http.Cookie{superadmin.cookie})
		return status
	}
	if status := remove(); status != http.StatusOK {
		t.Fatalf("remove status = %d", status)
	}
	if got := getOwnModel(router, player.cookie, ""); got.Code != http.StatusNoContent {
		t.Fatalf("expected the default character after removal, got %d", got.Code)
	}
	if status := remove(); status != http.StatusNotFound {
		t.Fatalf("expected 404 removing twice, got %d", status)
	}
}

func TestCharacterAdminRequiresSuperAdmin(t *testing.T) {
	router := setupAuthRouteTest(t)
	user := registerCharacterUser(t, router, "charuser", db.RoleUser)
	admin := registerCharacterUser(t, router, "charadmin", db.RoleAdmin)

	for name, session := range map[string]characterSession{"user": user, "admin": admin} {
		cookies := []*http.Cookie{session.cookie}
		if status, _, _, _ := performJSON(router, http.MethodGet, charactersPath, nil, cookies); status != http.StatusForbidden {
			t.Fatalf("%s list: expected 403, got %d", name, status)
		}
		if got := putModel(router, session.cookie, session.id, "own.glb", testGLB("own")); got.Code != http.StatusForbidden {
			t.Fatalf("%s assign: expected 403, got %d", name, got.Code)
		}
		if status, _, _, _ := performJSON(router, http.MethodDelete, charactersPath+"/"+session.id, nil, cookies); status != http.StatusForbidden {
			t.Fatalf("%s remove: expected 403, got %d", name, status)
		}
	}
	if status, _, _, _ := performJSON(router, http.MethodGet, charactersPath, nil, nil); status != http.StatusUnauthorized {
		t.Fatalf("anonymous list: expected 401, got %d", status)
	}
	if status, _, _, _ := performJSON(router, http.MethodGet, "/api/v1/character/model", nil, nil); status != http.StatusUnauthorized {
		t.Fatalf("anonymous model: expected 401, got %d", status)
	}
}

func TestCharacterModelRejectsBadUploads(t *testing.T) {
	router := setupAuthRouteTest(t)
	superadmin := registerCharacterUser(t, router, "charbad", db.RoleSuperAdmin)

	truncated := testGLB("truncated")
	truncated = truncated[:len(truncated)-1]
	atLimit := testGLB(string(make([]byte, maxCharacterModelBytes-glbHeaderBytes)))
	cases := []struct {
		name   string
		userID string
		data   []byte
		want   int
	}{
		{"not a GLB", superadmin.id, []byte("<html>not a model</html>"), http.StatusUnprocessableEntity},
		{"truncated", superadmin.id, truncated, http.StatusUnprocessableEntity},
		{"at the limit", superadmin.id, atLimit, http.StatusOK},
		{"one byte over", superadmin.id, append(atLimit[:len(atLimit):len(atLimit)], 0), http.StatusRequestEntityTooLarge},
		{"far over", superadmin.id, make([]byte, 2*maxCharacterModelBytes), http.StatusRequestEntityTooLarge},
		{"missing account", uuid.NewString(), testGLB("nobody"), http.StatusNotFound},
		{"bad account id", "nope", testGLB("nobody"), http.StatusBadRequest},
	}
	for _, tc := range cases {
		if got := putModel(router, superadmin.cookie, tc.userID, "model.glb", tc.data); got.Code != tc.want {
			t.Errorf("%s: expected %d, got %d body = %s", tc.name, tc.want, got.Code, got.Body)
		}
	}
}

type characterSession struct {
	id     string
	cookie *http.Cookie
}

func registerCharacterUser(t *testing.T, router *gin.Engine, prefix string, role string) characterSession {
	t.Helper()
	username := fmt.Sprintf("%s_%d", prefix, time.Now().UnixNano()%1_000_000_000)
	t.Cleanup(func() { cleanupRouteTestUser(t, username) })
	registerNotesUser(t, router, username)

	conn, err := db.GetConn(context.Background())
	if err != nil {
		t.Fatalf("failed to acquire db conn: %v", err)
	}
	defer conn.Release()
	var id string
	err = conn.QueryRow(context.Background(), "UPDATE users SET role = $1 WHERE username = $2 RETURNING id", role, username).Scan(&id)
	if err != nil {
		t.Fatalf("failed to set role: %v", err)
	}

	// The role travels in the token, so it takes effect at the next login.
	credentials := map[string]string{"username": username, "password": "Test1234"}
	status, body, cookies, _ := performJSON(router, http.MethodPost, "/api/v1/auth/login", credentials, nil)
	if status != http.StatusOK {
		t.Fatalf("login status = %d body = %s", status, body)
	}
	return characterSession{id: id, cookie: findCookie(cookies, auth.DefaultCookieName)}
}

func testGLB(content string) []byte {
	data := append([]byte("glTF"), make([]byte, 8)...)
	data = append(data, content...)
	binary.LittleEndian.PutUint32(data[4:], glbVersion)
	binary.LittleEndian.PutUint32(data[8:], uint32(len(data)))
	return data
}

func putModel(router *gin.Engine, cookie *http.Cookie, userID string, filename string, data []byte) *httptest.ResponseRecorder {
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	part, _ := form.CreateFormFile("model", filename)
	_, _ = part.Write(data)
	_ = form.Close()

	req := httptest.NewRequest(http.MethodPut, charactersPath+"/"+userID, &body)
	req.Header.Set("Content-Type", form.FormDataContentType())
	req.AddCookie(cookie)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, req)
	return recorder
}

func getOwnModel(router *gin.Engine, cookie *http.Cookie, etag string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/character/model", nil)
	req.AddCookie(cookie)
	if etag != "" {
		req.Header.Set("If-None-Match", etag)
	}
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, req)
	return recorder
}

func findCharacterAccount(t *testing.T, router *gin.Engine, cookie *http.Cookie, userID string) db.CharacterAccount {
	t.Helper()
	status, body, _, _ := performJSON(router, http.MethodGet, charactersPath, nil, []*http.Cookie{cookie})
	if status != http.StatusOK {
		t.Fatalf("list status = %d body = %s", status, body)
	}
	var response struct {
		Data struct {
			Accounts []db.CharacterAccount `json:"accounts"`
		} `json:"data"`
	}
	if err := json.Unmarshal([]byte(body), &response); err != nil {
		t.Fatalf("unmarshal: %v body=%s", err, body)
	}
	for _, account := range response.Data.Accounts {
		if account.ID == userID {
			return account
		}
	}
	t.Fatalf("account %s is not in the list", userID)
	return db.CharacterAccount{}
}
