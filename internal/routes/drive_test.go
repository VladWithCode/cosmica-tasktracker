package routes

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/drive"
)

const driveScope = "https://www.googleapis.com/auth/drive.file"

type fakeDriveFile struct {
	ID            string            `json:"id"`
	Name          string            `json:"name"`
	MimeType      string            `json:"mimeType"`
	Parents       []string          `json:"parents"`
	AppProperties map[string]string `json:"appProperties"`
	CreatedTime   time.Time         `json:"createdTime"`
	Size          string            `json:"size,omitempty"`
	content       []byte
	trashed       bool
}

// fakeGoogle answers like Google for one Google account.
type fakeGoogle struct {
	t         *testing.T
	mutex     sync.Mutex
	account   string
	scope     string
	challenge string
	full      bool
	down      bool
	lost      bool
	revoked   []string
	files     []*fakeDriveFile
	issued    int
}

func (g *fakeGoogle) RoundTrip(request *http.Request) (*http.Response, error) {
	g.mutex.Lock()
	defer g.mutex.Unlock()
	recorder := httptest.NewRecorder()
	if g.down {
		http.Error(recorder, "unavailable", http.StatusServiceUnavailable)
		return recorder.Result(), nil
	}
	switch request.URL.Host {
	case "oauth2.googleapis.com":
		g.serveToken(recorder, request)
	case "www.googleapis.com":
		if !strings.HasPrefix(request.Header.Get("Authorization"), "Bearer access-") {
			http.Error(recorder, `{"error":{"message":"no token"}}`, http.StatusUnauthorized)
			break
		}
		g.serveDrive(recorder, request)
	default:
		g.t.Errorf("unexpected request to %s", request.URL.Host)
	}
	return recorder.Result(), nil
}

func (g *fakeGoogle) serveToken(w http.ResponseWriter, request *http.Request) {
	if err := request.ParseForm(); err != nil {
		g.t.Error(err)
	}
	form := request.PostForm
	if request.URL.Path == "/revoke" {
		g.revoked = append(g.revoked, form.Get("token"))
		return
	}
	if form.Get("client_id") != "client" || form.Get("client_secret") != "secret" {
		g.t.Errorf("unexpected client in %v", form)
	}
	reply := map[string]string{"access_token": "access-" + g.account, "scope": g.scope}
	switch form.Get("grant_type") {
	case "authorization_code":
		sum := sha256.Sum256([]byte(form.Get("code_verifier")))
		if form.Get("code") != "good-code" || base64.RawURLEncoding.EncodeToString(sum[:]) != g.challenge {
			http.Error(w, `{"error":"invalid_grant","error_description":"Bad Request"}`, http.StatusBadRequest)
			return
		}
		g.issued++
		reply["refresh_token"] = fmt.Sprintf("refresh-%s-%d", g.account, g.issued)
	case "refresh_token":
		if g.lost || !strings.HasPrefix(form.Get("refresh_token"), "refresh-"+g.account) {
			http.Error(w, `{"error":"invalid_grant","error_description":"Token has been expired or revoked."}`, http.StatusBadRequest)
			return
		}
	}
	_ = json.NewEncoder(w).Encode(reply)
}

var fakeMark = regexp.MustCompile(`appProperties has \{ key='([^']+)' and value='([^']+)' \}`)

func (g *fakeGoogle) serveDrive(w http.ResponseWriter, request *http.Request) {
	id := strings.TrimPrefix(request.URL.Path, "/drive/v3/files/")
	switch {
	case request.URL.Path == "/drive/v3/about":
		_ = json.NewEncoder(w).Encode(map[string]any{"user": map[string]string{"permissionId": "id-" + g.account, "emailAddress": g.account + "@gmail.com"}})
	case request.URL.Path == "/drive/v3/files" && request.Method == http.MethodGet:
		query := request.URL.Query().Get("q")
		marks := fakeMark.FindAllStringSubmatch(query, -1)
		if len(marks) == 0 || !strings.HasSuffix(query, " and trashed = false") {
			g.t.Errorf("unexpected search %q", query)
		}
		found := []*fakeDriveFile{}
		for _, file := range g.files {
			matches := !file.trashed
			for _, mark := range marks {
				matches = matches && file.AppProperties[mark[1]] == mark[2]
			}
			if matches {
				found = append(found, file)
			}
		}
		slices.SortFunc(found, func(a, b *fakeDriveFile) int { return b.CreatedTime.Compare(a.CreatedTime) })
		_ = json.NewEncoder(w).Encode(map[string]any{"files": found})
	case request.URL.Path == "/drive/v3/files":
		file := &fakeDriveFile{}
		if err := json.NewDecoder(request.Body).Decode(file); err != nil {
			g.t.Error(err)
		}
		g.add(w, file)
	case request.URL.Path == "/upload/drive/v3/files":
		if g.full {
			http.Error(w, `{"error":{"code":403,"message":"full","errors":[{"reason":"storageQuotaExceeded"}]}}`, http.StatusForbidden)
			return
		}
		_, params, err := mime.ParseMediaType(request.Header.Get("Content-Type"))
		if err != nil {
			g.t.Error(err)
		}
		parts := multipart.NewReader(request.Body, params["boundary"])
		file := &fakeDriveFile{}
		metadata, err := parts.NextPart()
		if err != nil {
			g.t.Fatal(err)
		}
		if err := json.NewDecoder(metadata).Decode(file); err != nil {
			g.t.Error(err)
		}
		content, err := parts.NextPart()
		if err != nil {
			g.t.Fatal(err)
		}
		file.content, _ = io.ReadAll(content)
		file.Size = fmt.Sprint(len(file.content))
		g.add(w, file)
	default:
		index := slices.IndexFunc(g.files, func(file *fakeDriveFile) bool { return file.ID == id })
		if index < 0 {
			http.Error(w, `{"error":{"code":404,"message":"File not found","errors":[{"reason":"notFound"}]}}`, http.StatusNotFound)
			return
		}
		if request.Method == http.MethodPatch {
			g.files[index].trashed = true
			return
		}
		_, _ = w.Write(g.files[index].content)
	}
}

func (g *fakeGoogle) add(w http.ResponseWriter, file *fakeDriveFile) {
	file.ID = fmt.Sprintf("file-%d", len(g.files)+1)
	file.CreatedTime = time.Now().Add(time.Duration(len(g.files)) * time.Second)
	g.files = append(g.files, file)
	_ = json.NewEncoder(w).Encode(file)
}

func (g *fakeGoogle) visibleBackups() int {
	count := 0
	for _, file := range g.files {
		if !file.trashed && file.AppProperties["cosmicaBackup"] == "1" {
			count++
		}
	}
	return count
}

func setupDriveTest(t *testing.T) (*gin.Engine, *fakeGoogle) {
	t.Helper()
	router := setupAuthRouteTest(t)
	t.Setenv("GOOGLE_CLIENT_ID", "client")
	t.Setenv("GOOGLE_CLIENT_SECRET", "secret")
	t.Setenv("GOOGLE_REDIRECT_URL", "http://localhost:3000/profile/drive")
	t.Setenv("DRIVE_TOKEN_KEY", base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{7}, 32)))

	google := &fakeGoogle{t: t, account: "ana", scope: driveScope}
	original := drive.HTTPClient
	drive.HTTPClient = &http.Client{Transport: google}
	t.Cleanup(func() { drive.HTTPClient = original })
	return router, google
}

func driveRequest(t *testing.T, router *gin.Engine, method string, path string, payload any, wantStatus int, reply any, cookies ...*http.Cookie) []*http.Cookie {
	t.Helper()
	status, body, setCookies, _ := performJSONPayload(router, method, driveBasePath+path, payload, cookies)
	if status != wantStatus {
		t.Fatalf("%s %s = %d, want %d, body = %s", method, path, status, wantStatus, body)
	}
	if reply != nil {
		if err := json.Unmarshal([]byte(body), &struct {
			Data any `json:"data"`
		}{Data: reply}); err != nil {
			t.Fatal(err)
		}
	}
	return setCookies
}

func startDriveSignIn(t *testing.T, router *gin.Engine, google *fakeGoogle, session *http.Cookie) (state string, signIn *http.Cookie) {
	t.Helper()
	var reply struct {
		URL string `json:"url"`
	}
	cookies := driveRequest(t, router, http.MethodPost, "/sign-in", nil, http.StatusOK, &reply, session)
	address, err := url.Parse(reply.URL)
	if err != nil {
		t.Fatal(err)
	}
	query := address.Query()
	for key, want := range map[string]string{
		"scope": driveScope, "access_type": "offline", "prompt": "consent", "code_challenge_method": "S256",
		"redirect_uri": "http://localhost:3000/profile/drive", "client_id": "client", "response_type": "code",
	} {
		if query.Get(key) != want {
			t.Fatalf("%s = %q, want %q", key, query.Get(key), want)
		}
	}
	signIn = findCookie(cookies, driveSignInCookie)
	if signIn == nil || !signIn.HttpOnly || signIn.SameSite != http.SameSiteStrictMode {
		t.Fatalf("unexpected sign-in cookie %+v", signIn)
	}
	if strings.Contains(reply.URL, strings.Split(signIn.Value, ".")[1]) {
		t.Fatalf("the verifier must not reach the browser address")
	}
	google.challenge = query.Get("code_challenge")
	return query.Get("state"), signIn
}

func connectDrive(t *testing.T, router *gin.Engine, google *fakeGoogle, session *http.Cookie) {
	t.Helper()
	state, signIn := startDriveSignIn(t, router, google, session)
	driveRequest(t, router, http.MethodPost, "/connect", gin.H{"code": "good-code", "state": state}, http.StatusOK, nil, session, signIn)
}

type driveStatusReply struct {
	Drive drive.Status `json:"drive"`
}

func driveStatus(t *testing.T, router *gin.Engine, session *http.Cookie) drive.Status {
	t.Helper()
	var reply driveStatusReply
	driveRequest(t, router, http.MethodGet, "", nil, http.StatusOK, &reply, session)
	return reply.Drive
}

func TestDriveBackupAndRestore(t *testing.T) {
	router, google := setupDriveTest(t)
	session, userID := registerBackupUser(t, router, "drive")
	seedBackupAccount(t, router, session, userID)

	if status := driveStatus(t, router, session); !status.Configured || status.Connected {
		t.Fatalf("status before connecting = %+v", status)
	}
	driveRequest(t, router, http.MethodPost, "/backups", nil, http.StatusConflict, nil, session)
	connectDrive(t, router, google, session)
	if status := driveStatus(t, router, session); !status.Connected || status.Email != "ana@gmail.com" || status.LastBackupAt != nil {
		t.Fatalf("status after connecting = %+v", status)
	}

	connection, err := db.GetDriveConnection(context.Background(), userID)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(connection.RefreshToken, []byte("refresh-")) {
		t.Fatalf("the refresh token is stored in plain text")
	}

	driveRequest(t, router, http.MethodPost, "/backups", nil, http.StatusCreated, nil, session)
	if status := driveStatus(t, router, session); status.LastBackupAt == nil {
		t.Fatalf("the last backup date was not saved")
	}
	var list struct {
		Backups []drive.Backup `json:"backups"`
	}
	driveRequest(t, router, http.MethodGet, "/backups", nil, http.StatusOK, &list, session)
	if len(list.Backups) != 1 || !list.Backups[0].FromThisAccount || list.Backups[0].SizeBytes == 0 {
		t.Fatalf("backups = %+v", list.Backups)
	}

	execBackupSQL(t, `DELETE FROM notes WHERE user_id = $1`, userID)
	var restored struct {
		Result db.BackupRestoreResult `json:"result"`
	}
	for _, action := range []string{"preview", "restore"} {
		driveRequest(t, router, http.MethodPost, "/backups/"+list.Backups[0].ID+"/"+action, nil, http.StatusOK, &restored, session)
		if restored.Result.Notes.New != 2 || restored.Result.Tasks.New != 0 {
			t.Fatalf("%s = %+v", action, restored.Result)
		}
	}
	if notes := decodeBackup(t, exportBackup(t, router, session)).Notes; len(notes) != 2 {
		t.Fatalf("expected both notes back, got %d", len(notes))
	}
	driveRequest(t, router, http.MethodPost, "/backups/missing/restore", nil, http.StatusNotFound, nil, session)
}

func TestDriveKeepsRecentBackupsOfEachAccount(t *testing.T) {
	router, google := setupDriveTest(t)
	first, _ := registerBackupUser(t, router, "drivefirst")
	second, _ := registerBackupUser(t, router, "drivesecond")
	connectDrive(t, router, google, first)
	connectDrive(t, router, google, second)

	driveRequest(t, router, http.MethodPost, "/backups", nil, http.StatusCreated, nil, second)
	for range drive.KeptBackups + 2 {
		driveRequest(t, router, http.MethodPost, "/backups", nil, http.StatusCreated, nil, first)
	}
	if got := google.visibleBackups(); got != drive.KeptBackups+1 {
		t.Fatalf("kept %d backups, want %d of one account and 1 of the other", got, drive.KeptBackups)
	}
	folders := 0
	for _, file := range google.files {
		if file.AppProperties["cosmicaFolder"] == "1" {
			folders++
		}
	}
	if folders != 1 {
		t.Fatalf("created %d folders, want 1", folders)
	}

	// Revoking ends every token of the Google account, so the last one does it.
	driveRequest(t, router, http.MethodDelete, "", nil, http.StatusOK, nil, first)
	if len(google.revoked) != 0 {
		t.Fatalf("revoked while another account was connected")
	}
	driveRequest(t, router, http.MethodPost, "/backups", nil, http.StatusCreated, nil, second)
	driveRequest(t, router, http.MethodDelete, "", nil, http.StatusOK, nil, second)
	if len(google.revoked) != 1 || !strings.HasPrefix(google.revoked[0], "refresh-ana") {
		t.Fatalf("revoked = %v", google.revoked)
	}
	if status := driveStatus(t, router, second); status.Connected {
		t.Fatalf("still connected: %+v", status)
	}
}

func TestDriveConnectRejectsForeignSignIn(t *testing.T) {
	router, google := setupDriveTest(t)
	session, _ := registerBackupUser(t, router, "drivestate")
	other, _ := registerBackupUser(t, router, "driveother")
	state, signIn := startDriveSignIn(t, router, google, session)

	valid := gin.H{"code": "good-code", "state": state}
	driveRequest(t, router, http.MethodPost, "/connect", valid, http.StatusBadRequest, nil, session)
	driveRequest(t, router, http.MethodPost, "/connect", valid, http.StatusBadRequest, nil, other, signIn)
	driveRequest(t, router, http.MethodPost, "/connect", gin.H{"code": "good-code", "state": "x"}, http.StatusBadRequest, nil, session, signIn)
	driveRequest(t, router, http.MethodPost, "/connect", gin.H{"code": "bad-code", "state": state}, http.StatusBadRequest, nil, session, signIn)

	google.scope = "openid"
	driveRequest(t, router, http.MethodPost, "/connect", valid, http.StatusBadRequest, nil, session, signIn)
	if status := driveStatus(t, router, session); status.Connected {
		t.Fatalf("connected with a rejected sign-in: %+v", status)
	}
}

func TestDriveLostAccessAndFullDrive(t *testing.T) {
	router, google := setupDriveTest(t)
	session, _ := registerBackupUser(t, router, "drivelost")
	connectDrive(t, router, google, session)

	google.full = true
	status, body, _, _ := performJSONPayload(router, http.MethodPost, driveBasePath+"/backups", nil, []*http.Cookie{session})
	if status != http.StatusConflict || !strings.Contains(body, "drive_full") {
		t.Fatalf("full drive = %d %s", status, body)
	}
	google.full = false

	google.lost = true
	driveRequest(t, router, http.MethodPost, "/backups", nil, http.StatusConflict, nil, session)
	if got := driveStatus(t, router, session); !got.NeedsReconnect {
		t.Fatalf("status = %+v, want needs_reconnect", got)
	}

	google.lost = false
	connectDrive(t, router, google, session)
	if got := driveStatus(t, router, session); got.NeedsReconnect {
		t.Fatalf("still asks to reconnect: %+v", got)
	}
	driveRequest(t, router, http.MethodPost, "/backups", nil, http.StatusCreated, nil, session)

	google.account = "luis"
	connectDrive(t, router, google, session)
	if len(google.revoked) != 1 || !strings.HasPrefix(google.revoked[0], "refresh-ana") {
		t.Fatalf("the replaced drive was not revoked: %v", google.revoked)
	}
	if got := driveStatus(t, router, session); got.Email != "luis@gmail.com" || got.LastBackupAt != nil {
		t.Fatalf("status after changing drive = %+v", got)
	}
}

func TestDriveWithoutCredentials(t *testing.T) {
	router, _ := setupDriveTest(t)
	t.Setenv("DRIVE_TOKEN_KEY", "short")
	session, _ := registerBackupUser(t, router, "driveoff")
	if status := driveStatus(t, router, session); status.Configured {
		t.Fatalf("status = %+v", status)
	}
	driveRequest(t, router, http.MethodPost, "/sign-in", nil, http.StatusServiceUnavailable, nil, session)
}
