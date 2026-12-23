package drive

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"net/url"
	"strings"
	"time"
)

const (
	authorizeURL = "https://accounts.google.com/o/oauth2/v2/auth"
	tokenURL     = "https://oauth2.googleapis.com/token"
	revokeURL    = "https://oauth2.googleapis.com/revoke"
	apiURL       = "https://www.googleapis.com/drive/v3"
	uploadURL    = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size,appProperties"

	// fileScope only reaches files that this app created.
	fileScope = "https://www.googleapis.com/auth/drive.file"

	folderMimeType = "application/vnd.google-apps.folder"
	maxReplyBytes  = 1 << 20
)

// HTTPClient makes every request to Google. Tests replace it.
var HTTPClient = &http.Client{Timeout: 60 * time.Second}

// googleError is a request that Google answered with an error.
type googleError struct {
	status  int
	reason  string
	message string
}

func (e *googleError) Error() string {
	return fmt.Sprintf("google answered %d %s: %s", e.status, e.reason, e.message)
}

type tokenReply struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	Scope        string `json:"scope"`
}

type driveFile struct {
	ID            string            `json:"id,omitempty"`
	Name          string            `json:"name,omitempty"`
	MimeType      string            `json:"mimeType,omitempty"`
	Parents       []string          `json:"parents,omitempty"`
	AppProperties map[string]string `json:"appProperties,omitempty"`
	CreatedTime   *time.Time        `json:"createdTime,omitempty"`
	Size          int64             `json:"size,string,omitempty"`
}

func (cfg *config) exchangeCode(ctx context.Context, code string, verifier string) (*tokenReply, error) {
	return requestToken(ctx, url.Values{
		"grant_type":    {"authorization_code"},
		"client_id":     {cfg.clientID},
		"client_secret": {cfg.clientSecret},
		"redirect_uri":  {cfg.redirectURL},
		"code":          {code},
		"code_verifier": {verifier},
	})
}

func (cfg *config) refreshAccess(ctx context.Context, refreshToken string) (*tokenReply, error) {
	return requestToken(ctx, url.Values{
		"grant_type":    {"refresh_token"},
		"client_id":     {cfg.clientID},
		"client_secret": {cfg.clientSecret},
		"refresh_token": {refreshToken},
	})
}

func requestToken(ctx context.Context, form url.Values) (*tokenReply, error) {
	var reply tokenReply
	if err := call(ctx, http.MethodPost, tokenURL, "", formType, strings.NewReader(form.Encode()), &reply); err != nil {
		return nil, err
	}
	if reply.AccessToken == "" {
		return nil, fmt.Errorf("google sent no access token")
	}
	return &reply, nil
}

func revokeToken(ctx context.Context, token string) error {
	form := url.Values{"token": {token}}
	return call(ctx, http.MethodPost, revokeURL, "", formType, strings.NewReader(form.Encode()), nil)
}

func fetchAccount(ctx context.Context, accessToken string) (id string, email string, err error) {
	var reply struct {
		User struct {
			PermissionID string `json:"permissionId"`
			EmailAddress string `json:"emailAddress"`
		} `json:"user"`
	}
	if err := call(ctx, http.MethodGet, apiURL+"/about?fields=user(permissionId,emailAddress)", accessToken, "", nil, &reply); err != nil {
		return "", "", err
	}
	if reply.User.PermissionID == "" {
		return "", "", fmt.Errorf("google sent no account id")
	}
	return reply.User.PermissionID, reply.User.EmailAddress, nil
}

func searchFiles(ctx context.Context, accessToken string, query string) ([]driveFile, error) {
	params := url.Values{
		"q":        {query + " and trashed = false"},
		"orderBy":  {"createdTime desc"},
		"pageSize": {"100"},
		"fields":   {"files(id,name,createdTime,size,appProperties)"},
	}
	var reply struct {
		Files []driveFile `json:"files"`
	}
	err := call(ctx, http.MethodGet, apiURL+"/files?"+params.Encode(), accessToken, "", nil, &reply)
	return reply.Files, err
}

func createFolder(ctx context.Context, accessToken string, folder driveFile) (*driveFile, error) {
	folder.MimeType = folderMimeType
	content, err := json.Marshal(folder)
	if err != nil {
		return nil, err
	}
	var created driveFile
	return &created, call(ctx, http.MethodPost, apiURL+"/files?fields=id", accessToken, jsonType, bytes.NewReader(content), &created)
}

func uploadFile(ctx context.Context, accessToken string, metadata driveFile, content []byte) (*driveFile, error) {
	var body bytes.Buffer
	parts := multipart.NewWriter(&body)
	metadataPart, err := parts.CreatePart(textproto.MIMEHeader{"Content-Type": {jsonType}})
	if err != nil {
		return nil, err
	}
	if err := json.NewEncoder(metadataPart).Encode(metadata); err != nil {
		return nil, err
	}
	contentPart, err := parts.CreatePart(textproto.MIMEHeader{"Content-Type": {metadata.MimeType}})
	if err != nil {
		return nil, err
	}
	if _, err := contentPart.Write(content); err != nil {
		return nil, err
	}
	if err := parts.Close(); err != nil {
		return nil, err
	}

	var created driveFile
	err = call(ctx, http.MethodPost, uploadURL, accessToken, "multipart/related; boundary="+parts.Boundary(), &body, &created)
	return &created, err
}

func trashFile(ctx context.Context, accessToken string, id string) error {
	return call(ctx, http.MethodPatch, apiURL+"/files/"+url.PathEscape(id), accessToken, jsonType, strings.NewReader(`{"trashed":true}`), nil)
}

func downloadFile(ctx context.Context, accessToken string, id string) (io.ReadCloser, error) {
	response, err := send(ctx, http.MethodGet, apiURL+"/files/"+url.PathEscape(id)+"?alt=media", accessToken, "", nil)
	if err != nil {
		return nil, err
	}
	return response.Body, nil
}

const (
	formType = "application/x-www-form-urlencoded"
	jsonType = "application/json; charset=UTF-8"
)

func call(ctx context.Context, method string, target string, accessToken string, contentType string, body io.Reader, reply any) error {
	response, err := send(ctx, method, target, accessToken, contentType, body)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if reply == nil {
		return nil
	}
	return json.NewDecoder(io.LimitReader(response.Body, maxReplyBytes)).Decode(reply)
}

func send(ctx context.Context, method string, target string, accessToken string, contentType string, body io.Reader) (*http.Response, error) {
	request, err := http.NewRequestWithContext(ctx, method, target, body)
	if err != nil {
		return nil, err
	}
	if accessToken != "" {
		request.Header.Set("Authorization", "Bearer "+accessToken)
	}
	if contentType != "" {
		request.Header.Set("Content-Type", contentType)
	}
	response, err := HTTPClient.Do(request)
	if err != nil {
		return nil, err
	}
	if response.StatusCode >= http.StatusBadRequest {
		defer response.Body.Close()
		return nil, readGoogleError(response)
	}
	return response, nil
}

// readGoogleError understands both error formats: OAuth sends a code as text,
// Drive sends an object with a list of reasons.
func readGoogleError(response *http.Response) error {
	failure := &googleError{status: response.StatusCode}
	var reply struct {
		Error       json.RawMessage `json:"error"`
		Description string          `json:"error_description"`
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, maxReplyBytes)).Decode(&reply); err != nil {
		return failure
	}
	failure.message = reply.Description
	if json.Unmarshal(reply.Error, &failure.reason) == nil {
		return failure
	}
	var details struct {
		Message string `json:"message"`
		Errors  []struct {
			Reason string `json:"reason"`
		} `json:"errors"`
	}
	if json.Unmarshal(reply.Error, &details) == nil {
		failure.message = details.Message
		if len(details.Errors) > 0 {
			failure.reason = details.Errors[0].Reason
		}
	}
	return failure
}
