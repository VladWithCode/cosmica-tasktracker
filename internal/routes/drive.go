package routes

import (
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/drive"
	"github.com/vladwithcode/tasktracker/internal/httpx"
)

const (
	driveBasePath         = "/api/v1/backup/drive"
	driveSignInCookie     = "drive_sign_in"
	driveSignInCookieAge  = 10 * 60
	maxDriveSignInRequest = 16 << 10
)

type driveConnectRequest struct {
	Code  string `json:"code" binding:"required"`
	State string `json:"state" binding:"required"`
}

type driveSettingsRequest struct {
	AutoBackup *bool `json:"auto_backup" binding:"required"`
}

func registerDriveRoutes(router *gin.RouterGroup) {
	router.GET("/backup/drive", GetDriveStatus)
	router.POST("/backup/drive/sign-in", StartDriveSignIn)
	router.POST("/backup/drive/connect", ConnectDrive)
	router.DELETE("/backup/drive", DisconnectDrive)
	router.PUT("/backup/drive/settings", UpdateDriveSettings)
	router.GET("/backup/drive/backups", ListDriveBackups)
	router.POST("/backup/drive/backups", CreateDriveBackup)
	router.POST("/backup/drive/backups/:id/preview", PreviewDriveBackup)
	router.POST("/backup/drive/backups/:id/restore", RestoreDriveBackup)
}

func GetDriveStatus(c *gin.Context) {
	withDriveUser(c, func(userID string) {
		status, err := drive.GetStatus(c.Request.Context(), userID)
		if err != nil {
			rejectDrive(c, err)
			return
		}
		httpx.OK(c, gin.H{"drive": status}, "Estado de Google Drive")
	})
}

// StartDriveSignIn returns Google's address for the browser to open. Google
// sends the user back to a frontend page, not to the API: the session cookies
// are SameSite=Strict, so the browser leaves them out of that redirect.
func StartDriveSignIn(c *gin.Context) {
	withDriveUser(c, func(userID string) {
		signInURL, secret, err := drive.StartConnect(userID)
		if err != nil {
			rejectDrive(c, err)
			return
		}
		setDriveSignInCookie(c, secret, driveSignInCookieAge)
		httpx.OK(c, gin.H{"url": signInURL}, "Continúa en Google")
	})
}

func ConnectDrive(c *gin.Context) {
	withDriveUser(c, func(userID string) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxDriveSignInRequest)
		var request driveConnectRequest
		if err := c.ShouldBindJSON(&request); err != nil {
			httpx.BadRequest(c, "Información inválida")
			return
		}
		secret, _ := c.Cookie(driveSignInCookie)
		setDriveSignInCookie(c, "", -1)

		if err := drive.FinishConnect(c.Request.Context(), userID, secret, request.State, request.Code); err != nil {
			rejectDrive(c, err)
			return
		}
		httpx.OK(c, nil, "Google Drive conectado")
	})
}

func DisconnectDrive(c *gin.Context) {
	withDriveUser(c, func(userID string) {
		if err := drive.Disconnect(c.Request.Context(), userID); err != nil {
			rejectDrive(c, err)
			return
		}
		httpx.OK(c, nil, "Google Drive desconectado")
	})
}

func UpdateDriveSettings(c *gin.Context) {
	withDriveUser(c, func(userID string) {
		var request driveSettingsRequest
		if err := c.ShouldBindJSON(&request); err != nil {
			httpx.BadRequest(c, "Información inválida")
			return
		}
		if err := drive.SetAutoBackup(c.Request.Context(), userID, *request.AutoBackup); err != nil {
			rejectDrive(c, err)
			return
		}
		message := "Respaldo automático desactivado"
		if *request.AutoBackup {
			message = "Respaldo automático activado"
		}
		httpx.OK(c, nil, message)
	})
}

func ListDriveBackups(c *gin.Context) {
	withDriveUser(c, func(userID string) {
		backups, err := drive.ListBackups(c.Request.Context(), userID)
		if err != nil {
			rejectDrive(c, err)
			return
		}
		httpx.OK(c, gin.H{"backups": backups}, "Respaldos obtenidos")
	})
}

func CreateDriveBackup(c *gin.Context) {
	withDriveUser(c, func(userID string) {
		created, err := drive.CreateBackup(c.Request.Context(), userID)
		if err != nil {
			rejectDrive(c, err)
			return
		}
		httpx.Created(c, gin.H{"backup": created}, "Respaldo guardado en Google Drive")
	})
}

func PreviewDriveBackup(c *gin.Context) {
	restoreDriveBackup(c, true, "Respaldo revisado")
}

func RestoreDriveBackup(c *gin.Context) {
	restoreDriveBackup(c, false, "Respaldo restaurado")
}

func restoreDriveBackup(c *gin.Context, dryRun bool, message string) {
	withDriveUser(c, func(userID string) {
		content, err := drive.OpenBackup(c.Request.Context(), userID, c.Param("id"))
		if err != nil {
			rejectDrive(c, err)
			return
		}
		defer content.Close()
		restoreBackupContent(c, userID, content, dryRun, message)
	})
}

func withDriveUser(c *gin.Context, handle func(userID string)) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}
	handle(authData.ID)
}

func setDriveSignInCookie(c *gin.Context, value string, maxAge int) {
	c.SetSameSite(http.SameSiteStrictMode)
	c.SetCookie(driveSignInCookie, value, maxAge, driveBasePath, "", auth.UseSecureCookies, true)
}

// rejectDrive never answers 401: the frontend would take it as an expired session.
func rejectDrive(c *gin.Context, err error) {
	log.Printf("drive: %v", err)

	switch {
	case errors.Is(err, drive.ErrNotConfigured):
		httpx.ErrorCode(c, http.StatusServiceUnavailable, "drive_not_configured", "Google Drive no está disponible")
	case errors.Is(err, drive.ErrNotConnected):
		httpx.Conflict(c, "drive_not_connected", "Conecta tu Google Drive primero")
	case errors.Is(err, drive.ErrNeedsReconnect):
		httpx.Conflict(c, "drive_needs_reconnect", "Se perdió el acceso a tu Google Drive. Vuelve a conectarlo")
	case errors.Is(err, drive.ErrInvalidState), errors.Is(err, drive.ErrInvalidCode):
		httpx.ErrorCode(c, http.StatusBadRequest, "drive_sign_in_expired", "La conexión con Google caducó. Inténtalo de nuevo")
	case errors.Is(err, drive.ErrScopeDenied):
		httpx.ErrorCode(c, http.StatusBadRequest, "drive_scope_denied", "Falta el permiso para guardar archivos en tu Google Drive")
	case errors.Is(err, drive.ErrDriveFull):
		httpx.Conflict(c, "drive_full", "Tu Google Drive no tiene espacio")
	case errors.Is(err, drive.ErrBackupNotFound):
		httpx.ErrorCode(c, http.StatusNotFound, "drive_backup_not_found", "El respaldo ya no está en tu Google Drive")
	default:
		httpx.ErrorCode(c, http.StatusBadGateway, "drive_unavailable", "Google Drive no respondió. Inténtalo más tarde")
	}
}
