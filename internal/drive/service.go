package drive

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/vladwithcode/tasktracker/internal/backup"
	"github.com/vladwithcode/tasktracker/internal/db"
)

const (
	// KeptBackups is how many backups each account keeps in its Drive.
	KeptBackups = 8

	backupInterval = 7 * 24 * time.Hour

	folderName = "Cosmica"

	// Private marks on our files. The user mark keeps one account from trashing
	// the backups of another one that shares the same Drive.
	backupMark = "cosmicaBackup"
	folderMark = "cosmicaFolder"
	userMark   = "cosmicaUser"
)

var (
	ErrNotConfigured  = errors.New("google drive is not configured")
	ErrNotConnected   = errors.New("google drive is not connected")
	ErrNeedsReconnect = errors.New("google drive access was lost")
	ErrInvalidState   = errors.New("google sign-in does not match this session")
	ErrInvalidCode    = errors.New("google sign-in code is invalid or expired")
	ErrScopeDenied    = errors.New("google drive permission was not granted")
	ErrDriveFull      = errors.New("google drive is full")
	ErrBackupNotFound = errors.New("drive backup not found")
)

type Status struct {
	Configured     bool       `json:"configured"`
	Connected      bool       `json:"connected"`
	Email          string     `json:"email"`
	NeedsReconnect bool       `json:"needs_reconnect"`
	LastBackupAt   *time.Time `json:"last_backup_at"`
	AutoBackup     bool       `json:"auto_backup"`
	// NextBackupAt is null while no automatic backup is planned.
	NextBackupAt *time.Time `json:"next_backup_at"`
	// Problem is set while automatic backups keep failing.
	Problem *string `json:"problem"`
}

type Backup struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
	SizeBytes int64     `json:"size_bytes"`
	// FromThisAccount is false for backups of another account, or of this one
	// before it was created again.
	FromThisAccount bool `json:"from_this_account"`
}

func GetStatus(ctx context.Context, userID string) (*Status, error) {
	if !IsConfigured() {
		return &Status{}, nil
	}
	connection, err := db.GetDriveConnection(ctx, userID)
	if errors.Is(err, db.ErrDriveConnectionNotFound) {
		return &Status{Configured: true}, nil
	}
	if err != nil {
		return nil, err
	}
	status := &Status{
		Configured:     true,
		Connected:      true,
		Email:          connection.Email,
		NeedsReconnect: connection.NeedsReconnect,
		LastBackupAt:   connection.LastBackupAt,
		AutoBackup:     connection.AutoBackup,
		Problem:        connection.BackupProblem,
	}
	if connection.AutoBackup && !connection.NeedsReconnect {
		status.NextBackupAt = &connection.NextBackupAt
	}
	return status, nil
}

// SetAutoBackup turns the weekly backup on or off.
func SetAutoBackup(ctx context.Context, userID string, enabled bool) error {
	if !IsConfigured() {
		return ErrNotConfigured
	}
	err := db.SetDriveAutoBackup(ctx, userID, enabled, backupInterval)
	if errors.Is(err, db.ErrDriveConnectionNotFound) {
		return ErrNotConnected
	}
	return err
}

// StartConnect returns Google's sign-in address and a secret that the browser
// keeps until FinishConnect.
func StartConnect(userID string) (signInURL string, secret string, err error) {
	cfg, err := loadConfig()
	if err != nil {
		return "", "", err
	}
	state, err := randomText()
	if err != nil {
		return "", "", err
	}
	verifier, err := randomText()
	if err != nil {
		return "", "", err
	}
	challenge := sha256.Sum256([]byte(verifier))
	params := url.Values{
		"client_id":             {cfg.clientID},
		"redirect_uri":          {cfg.redirectURL},
		"response_type":         {"code"},
		"scope":                 {fileScope},
		"state":                 {state},
		"code_challenge":        {base64.RawURLEncoding.EncodeToString(challenge[:])},
		"code_challenge_method": {"S256"},
		// Google only sends a refresh token for offline access, and only repeats
		// it for a known account when consent is asked again.
		"access_type": {"offline"},
		"prompt":      {"consent"},
	}
	return authorizeURL + "?" + params.Encode(), strings.Join([]string{state, verifier, userID}, "."), nil
}

// FinishConnect links the Drive after Google sent the user back. The secret
// proves that this browser and account started the sign-in.
func FinishConnect(ctx context.Context, userID string, secret string, state string, code string) error {
	cfg, err := loadConfig()
	if err != nil {
		return err
	}
	parts := strings.Split(secret, ".")
	if len(parts) != 3 || parts[0] == "" || parts[2] != userID ||
		subtle.ConstantTimeCompare([]byte(parts[0]), []byte(state)) != 1 {
		return ErrInvalidState
	}

	token, err := cfg.exchangeCode(ctx, code, parts[1])
	if err != nil {
		if hasReason(err, "invalid_grant") {
			return fmt.Errorf("%w: %w", ErrInvalidCode, err)
		}
		return err
	}
	if !slices.Contains(strings.Fields(token.Scope), fileScope) {
		return ErrScopeDenied
	}
	if token.RefreshToken == "" {
		return errors.New("google sent no refresh token")
	}
	accountID, email, err := fetchAccount(ctx, token.AccessToken)
	if err != nil {
		return err
	}
	sealed, err := sealToken(cfg.tokenKey, userID, token.RefreshToken)
	if err != nil {
		return err
	}

	previous, err := db.GetDriveConnection(ctx, userID)
	if err != nil && !errors.Is(err, db.ErrDriveConnectionNotFound) {
		return err
	}
	if err := db.SaveDriveConnection(ctx, &db.DriveConnection{
		UserID:          userID,
		GoogleAccountID: accountID,
		Email:           email,
		RefreshToken:    sealed,
	}, backupInterval); err != nil {
		return err
	}
	if previous != nil && previous.GoogleAccountID != accountID {
		cfg.revokeUnlessShared(ctx, previous)
	}
	return nil
}

// Disconnect forgets the Drive. The backups stay in it.
func Disconnect(ctx context.Context, userID string) error {
	cfg, err := loadConfig()
	if err != nil {
		return err
	}
	connection, err := db.DeleteDriveConnection(ctx, userID)
	if errors.Is(err, db.ErrDriveConnectionNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	cfg.revokeUnlessShared(ctx, connection)
	return nil
}

// ForgetAccount gives the permission back to Google after an account was deleted
// together with its connection.
func ForgetAccount(ctx context.Context, connection *db.DriveConnection) {
	cfg, err := loadConfig()
	if err != nil {
		return
	}
	cfg.revokeUnlessShared(ctx, connection)
}

// revokeUnlessShared gives the permission back to Google. Revoking ends every
// token of that Google account, so it is skipped while another account uses it.
// Failing is not an error: our copy of the token is already gone.
func (cfg *config) revokeUnlessShared(ctx context.Context, connection *db.DriveConnection) {
	linked, err := db.IsGoogleAccountLinked(ctx, connection.GoogleAccountID)
	if err != nil {
		log.Printf("drive: check shared google account: %v", err)
		return
	}
	if linked {
		return
	}
	token, err := openToken(cfg.tokenKey, connection.UserID, connection.RefreshToken)
	if err != nil {
		log.Printf("drive: open token to revoke: %v", err)
		return
	}
	if err := revokeToken(ctx, token); err != nil {
		log.Printf("drive: revoke: %v", err)
	}
}

func CreateBackup(ctx context.Context, userID string) (*Backup, error) {
	data, err := db.ExportBackupData(ctx, userID)
	if err != nil {
		return nil, err
	}
	return saveBackup(ctx, userID, data)
}

func saveBackup(ctx context.Context, userID string, data *db.BackupData) (*Backup, error) {
	accessToken, err := openDrive(ctx, userID)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	var content bytes.Buffer
	if err := backup.Encode(&content, backup.NewFile(data, now)); err != nil {
		return nil, err
	}
	folderID, err := findOrCreateFolder(ctx, accessToken)
	if err != nil {
		return nil, driveError(err)
	}
	created, err := uploadFile(ctx, accessToken, driveFile{
		Name:          fmt.Sprintf("cosmica-respaldo-%s.json.gz", now.Format("2006-01-02-150405")),
		MimeType:      "application/gzip",
		Parents:       []string{folderID},
		AppProperties: map[string]string{backupMark: "1", userMark: userID},
	}, content.Bytes())
	if err != nil {
		return nil, driveError(err)
	}

	if err := db.SetDriveLastBackup(ctx, userID, now, now.Add(backupInterval)); err != nil {
		log.Printf("drive: save last backup date: %v", err)
	}
	if err := trashOldBackups(ctx, accessToken, userID); err != nil {
		log.Printf("drive: trash old backups: %v", err)
	}
	result := toBackup(*created, userID)
	return &result, nil
}

func ListBackups(ctx context.Context, userID string) ([]Backup, error) {
	accessToken, err := openDrive(ctx, userID)
	if err != nil {
		return nil, err
	}
	files, err := searchFiles(ctx, accessToken, hasMark(backupMark, "1"))
	if err != nil {
		return nil, driveError(err)
	}
	backups := make([]Backup, len(files))
	for i, file := range files {
		backups[i] = toBackup(file, userID)
	}
	return backups, nil
}

// OpenBackup downloads a backup. The caller closes it.
func OpenBackup(ctx context.Context, userID string, id string) (io.ReadCloser, error) {
	accessToken, err := openDrive(ctx, userID)
	if err != nil {
		return nil, err
	}
	content, err := downloadFile(ctx, accessToken, id)
	if err != nil {
		var failure *googleError
		if errors.As(err, &failure) && failure.status == http.StatusNotFound {
			return nil, ErrBackupNotFound
		}
		return nil, driveError(err)
	}
	return content, nil
}

// openDrive returns an access token for the account's Drive. When Google no
// longer accepts the connection, it is marked so the user is asked to renew it.
func openDrive(ctx context.Context, userID string) (string, error) {
	cfg, err := loadConfig()
	if err != nil {
		return "", err
	}
	connection, err := db.GetDriveConnection(ctx, userID)
	if errors.Is(err, db.ErrDriveConnectionNotFound) {
		return "", ErrNotConnected
	}
	if err != nil {
		return "", err
	}
	if connection.NeedsReconnect {
		return "", ErrNeedsReconnect
	}

	refreshToken, err := openToken(cfg.tokenKey, userID, connection.RefreshToken)
	if err != nil {
		return "", markNeedsReconnect(ctx, connection, err)
	}
	token, err := cfg.refreshAccess(ctx, refreshToken)
	if err != nil {
		if hasReason(err, "invalid_grant") {
			return "", markNeedsReconnect(ctx, connection, err)
		}
		return "", err
	}
	return token.AccessToken, nil
}

func markNeedsReconnect(ctx context.Context, connection *db.DriveConnection, cause error) error {
	if err := db.MarkDriveNeedsReconnect(ctx, connection); err != nil {
		log.Printf("drive: mark connection as lost: %v", err)
	}
	return fmt.Errorf("%w: %w", ErrNeedsReconnect, cause)
}

func findOrCreateFolder(ctx context.Context, accessToken string) (string, error) {
	folders, err := searchFiles(ctx, accessToken, hasMark(folderMark, "1"))
	if err != nil {
		return "", err
	}
	if len(folders) > 0 {
		return folders[0].ID, nil
	}
	folder, err := createFolder(ctx, accessToken, driveFile{
		Name:          folderName,
		AppProperties: map[string]string{folderMark: "1"},
	})
	if err != nil {
		return "", err
	}
	return folder.ID, nil
}

// trashOldBackups uses the trash, so the user can still recover them there.
func trashOldBackups(ctx context.Context, accessToken string, userID string) error {
	files, err := searchFiles(ctx, accessToken, hasMark(backupMark, "1")+" and "+hasMark(userMark, userID))
	if err != nil {
		return err
	}
	for _, file := range files[min(KeptBackups, len(files)):] {
		if err := trashFile(ctx, accessToken, file.ID); err != nil {
			return err
		}
	}
	return nil
}

func hasMark(key string, value string) string {
	return fmt.Sprintf("appProperties has { key='%s' and value='%s' }", key, value)
}

func toBackup(file driveFile, userID string) Backup {
	result := Backup{
		ID:              file.ID,
		Name:            file.Name,
		SizeBytes:       file.Size,
		FromThisAccount: file.AppProperties[userMark] == userID,
	}
	if file.CreatedTime != nil {
		result.CreatedAt = *file.CreatedTime
	}
	return result
}

func driveError(err error) error {
	if hasReason(err, "storageQuotaExceeded") {
		return fmt.Errorf("%w: %w", ErrDriveFull, err)
	}
	return err
}

func hasReason(err error, reason string) bool {
	var failure *googleError
	return errors.As(err, &failure) && failure.reason == reason
}

func randomText() (string, error) {
	random := make([]byte, 32)
	if _, err := rand.Read(random); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(random), nil
}
