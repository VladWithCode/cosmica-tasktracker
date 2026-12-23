package routes

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/backup"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/httpx"
)

func registerBackupRoutes(router *gin.RouterGroup) {
	router.GET("/backup/export", ExportBackup)
	router.POST("/backup/preview", PreviewBackup)
	router.POST("/backup/restore", RestoreBackup)
}

// ExportBackup downloads the authenticated user's routines, task history, notes
// and purchases as a gzipped JSON file.
func ExportBackup(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	data, err := db.ExportBackupData(c.Request.Context(), authData.ID)
	if err != nil {
		log.Printf("backup: export error: %v", err)
		httpx.ServerError(c, "Error al generar el respaldo")
		return
	}

	now := time.Now()
	var content bytes.Buffer
	if err := backup.Encode(&content, backup.NewFile(data, now)); err != nil {
		log.Printf("backup: encode error: %v", err)
		httpx.ServerError(c, "Error al generar el respaldo")
		return
	}

	filename := fmt.Sprintf("cosmica-respaldo-%s.json.gz", now.Format("2006-01-02"))
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "application/gzip", content.Bytes())
}

// PreviewBackup reports what a restore would add, without saving anything.
func PreviewBackup(c *gin.Context) {
	restoreUploadedBackup(c, true, "Respaldo revisado")
}

// RestoreBackup adds the rows missing from the account. Existing rows are never
// modified or deleted.
func RestoreBackup(c *gin.Context) {
	restoreUploadedBackup(c, false, "Respaldo restaurado")
}

// The request body is the backup file itself, not a multipart form.
func restoreUploadedBackup(c *gin.Context, dryRun bool, message string) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}
	restoreBackupContent(c, authData.ID, c.Request.Body, dryRun, message)
}

func restoreBackupContent(c *gin.Context, userID string, content io.ReadCloser, dryRun bool, message string) {
	file, err := backup.Decode(http.MaxBytesReader(c.Writer, content, backup.MaxUploadBytes))
	if err != nil {
		rejectBackup(c, err)
		return
	}

	result, err := db.RestoreBackupData(c.Request.Context(), userID, &file.BackupData, dryRun)
	if err != nil {
		rejectBackup(c, err)
		return
	}

	httpx.OK(c, gin.H{"exported_at": file.ExportedAt, "result": result}, message)
}

func rejectBackup(c *gin.Context, err error) {
	log.Printf("backup: restore error: %v", err)

	var tooLarge *http.MaxBytesError
	switch {
	case errors.As(err, &tooLarge), errors.Is(err, backup.ErrTooLarge):
		httpx.ErrorCode(c, http.StatusRequestEntityTooLarge, "backup_too_large", "El respaldo es demasiado grande")
	case errors.Is(err, backup.ErrUnsupportedVersion):
		httpx.Unprocessable(c, nil, "backup_version_unsupported", "El respaldo se creó con una versión más reciente de la app")
	case errors.Is(err, backup.ErrInvalidFile), errors.Is(err, db.ErrBackupRejected):
		httpx.Unprocessable(c, nil, "backup_invalid", "El archivo no es un respaldo válido")
	default:
		httpx.ServerError(c, "Error al restaurar el respaldo")
	}
}
