// Package drive stores user backups in the user's own Google Drive.
package drive

import (
	"encoding/base64"
	"log"
	"os"
	"strings"
)

const tokenKeyBytes = 32

type config struct {
	clientID     string
	clientSecret string
	redirectURL  string
	tokenKey     []byte
}

// loadConfig returns ErrNotConfigured unless every variable is set, so a
// deployment without Google credentials simply does not offer the feature.
func loadConfig() (*config, error) {
	cfg := &config{
		clientID:     strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
		clientSecret: strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_SECRET")),
		redirectURL:  strings.TrimSpace(os.Getenv("GOOGLE_REDIRECT_URL")),
	}
	encodedKey := strings.TrimSpace(os.Getenv("DRIVE_TOKEN_KEY"))
	if cfg.clientID == "" || cfg.clientSecret == "" || cfg.redirectURL == "" || encodedKey == "" {
		return nil, ErrNotConfigured
	}

	key, err := base64.StdEncoding.DecodeString(encodedKey)
	if err != nil || len(key) != tokenKeyBytes {
		log.Printf("drive: DRIVE_TOKEN_KEY must be %d bytes in base64", tokenKeyBytes)
		return nil, ErrNotConfigured
	}
	cfg.tokenKey = key
	return cfg, nil
}

// IsConfigured reports whether this deployment can connect to Google Drive.
func IsConfigured() bool {
	_, err := loadConfig()
	return err == nil
}
