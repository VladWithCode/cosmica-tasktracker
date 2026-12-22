package routes

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/httpx"
)

const (
	maxCharacterModelBytes = 5 << 20
	// multipartOverheadBytes leaves room for the form around the file.
	multipartOverheadBytes = 64 << 10
	maxFilenameRunes       = 120
	glbHeaderBytes         = 12
	glbVersion             = 2
)

func registerCharacterRoutes(router *gin.RouterGroup) {
	router.GET("/character/model", GetOwnCharacterModel)

	admin := router.Group("/admin/characters", auth.RequireAccessLevel(auth.AccessLevelSuperAdmin))
	admin.GET("", GetCharacterAccounts)
	admin.PUT("/:userId", AssignCharacterModel)
	admin.DELETE("/:userId", RemoveCharacterModel)
}

// GetOwnCharacterModel sends the GLB assigned to the authenticated user, or 204
// when the user has the default character, which the frontend ships itself.
func GetOwnCharacterModel(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	// The browser keeps its copy but asks every time, so a new model shows at once.
	c.Header("Cache-Control", "private, no-cache")

	version, err := db.GetCharacterModelVersion(c.Request.Context(), authData.ID)
	if err == nil && c.GetHeader("If-None-Match") == characterModelETag(authData.ID, version) {
		c.Header("ETag", characterModelETag(authData.ID, version))
		c.Status(http.StatusNotModified)
		return
	}

	var data []byte
	if err == nil {
		data, version, err = db.GetCharacterModel(c.Request.Context(), authData.ID)
	}
	if errors.Is(err, db.ErrCharacterModelNotFound) {
		c.Status(http.StatusNoContent)
		return
	}
	if err != nil {
		log.Printf("characters: get model error: %v", err)
		httpx.ServerError(c, "Error al obtener el personaje")
		return
	}

	c.Header("ETag", characterModelETag(authData.ID, version))
	c.Data(http.StatusOK, "model/gltf-binary", data)
}

// GetCharacterAccounts lists every account with its assigned model.
func GetCharacterAccounts(c *gin.Context) {
	accounts, err := db.GetCharacterAccounts(c.Request.Context())
	if err != nil {
		log.Printf("characters: list error: %v", err)
		httpx.ServerError(c, "Error al obtener las cuentas")
		return
	}

	httpx.OK(c, gin.H{"accounts": accounts}, "Cuentas obtenidas")
}

// AssignCharacterModel stores the GLB in the "model" form field for an account.
func AssignCharacterModel(c *gin.Context) {
	userID, ok := characterUserID(c)
	if !ok {
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxCharacterModelBytes+multipartOverheadBytes)
	file, header, err := c.Request.FormFile("model")
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			rejectLargeModel(c)
			return
		}
		httpx.BadRequest(c, "Falta el archivo del modelo")
		return
	}
	defer file.Close()

	if header.Size > maxCharacterModelBytes {
		rejectLargeModel(c)
		return
	}
	data, err := io.ReadAll(file)
	if err != nil {
		log.Printf("characters: read upload error: %v", err)
		httpx.ServerError(c, "Error al leer el modelo")
		return
	}
	if !isGLB(data) {
		httpx.Unprocessable(c, nil, "invalid_model", "El archivo no es un modelo GLB válido")
		return
	}

	err = db.SetCharacterModel(c.Request.Context(), userID, cleanModelFilename(header.Filename), data)
	if err != nil {
		if errors.Is(err, db.ErrCharacterAccountNotFound) {
			httpx.NotFound(c, "Usuario no encontrado")
			return
		}
		log.Printf("characters: assign error: %v", err)
		httpx.ServerError(c, "Error al asignar el modelo")
		return
	}

	httpx.OK(c, nil, "Modelo asignado")
}

// RemoveCharacterModel returns an account to the default character.
func RemoveCharacterModel(c *gin.Context) {
	userID, ok := characterUserID(c)
	if !ok {
		return
	}

	if err := db.DeleteCharacterModel(c.Request.Context(), userID); err != nil {
		if errors.Is(err, db.ErrCharacterModelNotFound) {
			httpx.NotFound(c, "Esta cuenta no tiene un modelo asignado")
			return
		}
		log.Printf("characters: remove error: %v", err)
		httpx.ServerError(c, "Error al quitar el modelo")
		return
	}

	httpx.OK(c, nil, "Modelo retirado")
}

func characterUserID(c *gin.Context) (string, bool) {
	userID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		httpx.BadRequest(c, "ID de usuario inválido")
		return "", false
	}
	return userID.String(), true
}

func rejectLargeModel(c *gin.Context) {
	httpx.ErrorCode(
		c,
		http.StatusRequestEntityTooLarge,
		"model_too_large",
		fmt.Sprintf("El modelo no puede pasar de %d MB", maxCharacterModelBytes>>20),
	)
}

func characterModelETag(userID string, version time.Time) string {
	return fmt.Sprintf(`"%s-%d"`, userID, version.UnixMicro())
}

// isGLB checks the header of a binary glTF 2.0 file: magic, version and total length.
func isGLB(data []byte) bool {
	return len(data) > glbHeaderBytes &&
		string(data[:4]) == "glTF" &&
		binary.LittleEndian.Uint32(data[4:8]) == glbVersion &&
		uint64(binary.LittleEndian.Uint32(data[8:12])) == uint64(len(data))
}

func cleanModelFilename(name string) string {
	name = strings.TrimSpace(strings.ToValidUTF8(filepath.Base(name), ""))
	name = strings.ReplaceAll(name, "\x00", "")
	if runes := []rune(name); len(runes) > maxFilenameRunes {
		name = string(runes[:maxFilenameRunes])
	}
	return name
}
