package routes

import (
	"bytes"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/httpx"
	"github.com/vladwithcode/tasktracker/internal/notes"
)

type noteRequest struct {
	// Title is nil when the client does not send it, which an update takes as
	// "leave it as it is".
	Title   *string `json:"title"`
	Content string  `json:"content"`
}

var noteTitleTooLongMessage = fmt.Sprintf("El título no puede tener más de %d caracteres", db.NoteTitleMaxLength)

func registerNotesRoutes(router *gin.RouterGroup) {
	router.GET("/notes", GetNotes)
	router.GET("/notes/history", GetNotesHistory)
	router.GET("/notes/export", ExportNotes)
	router.GET("/notes/:id", GetNote)
	router.POST("/notes", CreateNote)
	router.PUT("/notes/:id", UpdateNote)
	router.DELETE("/notes/:id", DeleteNote)
}

// GetNotes lists notes for the authenticated user on a given date.
// Query: ?date=YYYY-MM-DD (defaults to today in server timezone).
func GetNotes(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	dateStr := strings.TrimSpace(c.Query("date"))
	date, err := parseNoteDate(dateStr)
	if err != nil {
		httpx.BadRequest(c, "Fecha inválida (formato esperado YYYY-MM-DD)")
		return
	}

	notes, err := db.GetNotesByDate(c.Request.Context(), authData.ID, date)
	if err != nil {
		log.Printf("notes: list error: %v", err)
		httpx.ServerError(c, "Error al obtener notas")
		return
	}

	httpx.OK(c, gin.H{"notes": notes, "date": date.Format("2006-01-02")}, "Notas obtenidas")
}

// GetNotesHistory returns the per-day note count over a date range.
// Query: ?from=YYYY-MM-DD&to=YYYY-MM-DD (defaults to the last 7 days).
func GetNotesHistory(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	from, to, err := parseDateRange(c)
	if err != nil {
		httpx.BadRequest(c, err.Error())
		return
	}

	history, err := db.GetNotesHistory(c.Request.Context(), authData.ID, from, to)
	if err != nil {
		log.Printf("notes: history error: %v", err)
		httpx.ServerError(c, "Error al obtener historial de notas")
		return
	}

	httpx.OK(c, gin.H{"history": history}, "Historial de notas obtenido")
}

// ExportNotes downloads the user's notes as a zip of text files.
// Query: ?from=YYYY-MM-DD&to=YYYY-MM-DD, both days included. Without them, all
// notes are exported.
func ExportNotes(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	from, to, err := parseExportRange(c)
	if err != nil {
		httpx.BadRequest(c, err.Error())
		return
	}

	exported, err := db.GetNotesForExport(c.Request.Context(), authData.ID, from, to)
	if err != nil {
		log.Printf("notes: export error: %v", err)
		httpx.ServerError(c, "Error al exportar notas")
		return
	}
	if len(exported) == 0 {
		message := "No tienes notas para exportar"
		if from != nil {
			message = "No hay notas para exportar en esas fechas"
		}
		httpx.NotFound(c, message)
		return
	}

	var content bytes.Buffer
	if err := notes.WriteArchive(&content, exported); err != nil {
		log.Printf("notes: export archive error: %v", err)
		httpx.ServerError(c, "Error al exportar notas")
		return
	}

	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, exportFilename(from, to)))
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "application/zip", content.Bytes())
}

// parseExportRange returns nil dates when the request has none. Unlike
// parseDateRange, it has no default and no maximum length.
func parseExportRange(c *gin.Context) (*time.Time, *time.Time, error) {
	fromValue, toValue := strings.TrimSpace(c.Query("from")), strings.TrimSpace(c.Query("to"))
	if fromValue == "" && toValue == "" {
		return nil, nil, nil
	}
	from, err := parseDateOnly(fromValue)
	if err != nil {
		return nil, nil, errors.New("Fecha inicial inválida")
	}
	to, err := parseDateOnly(toValue)
	if err != nil {
		return nil, nil, errors.New("Fecha final inválida")
	}
	if from.After(to) {
		return nil, nil, errors.New("La fecha inicial no puede ser posterior a la fecha final")
	}
	return &from, &to, nil
}

func exportFilename(from *time.Time, to *time.Time) string {
	if from == nil || to == nil {
		return fmt.Sprintf("cosmica-notas-%s.zip", time.Now().Format(time.DateOnly))
	}
	if from.Equal(*to) {
		return fmt.Sprintf("cosmica-notas-del-%s.zip", from.Format(time.DateOnly))
	}
	return fmt.Sprintf("cosmica-notas-%s-a-%s.zip", from.Format(time.DateOnly), to.Format(time.DateOnly))
}

// GetNote returns a single note owned by the authenticated user.
func GetNote(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	noteID := strings.TrimSpace(c.Param("id"))
	if _, err := uuid.Parse(noteID); err != nil {
		httpx.BadRequest(c, "ID de nota inválido")
		return
	}

	note, err := db.GetNoteByID(c.Request.Context(), noteID, authData.ID)
	if err != nil {
		if errors.Is(err, db.ErrNoteNotFound) {
			httpx.NotFound(c, "Nota no encontrada")
			return
		}
		log.Printf("notes: get error: %v", err)
		httpx.ServerError(c, "Error al obtener nota")
		return
	}

	httpx.OK(c, gin.H{"note": note}, "Nota obtenida")
}

// CreateNote inserts a new note for the authenticated user.
func CreateNote(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	var req noteRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.BadRequest(c, "Payload inválido")
		return
	}

	title := ""
	if req.Title != nil {
		title = *req.Title
	}
	note, err := db.CreateNote(c.Request.Context(), authData.ID, title, req.Content)
	if err != nil {
		switch {
		case errors.Is(err, db.ErrNoteContentEmpty):
			httpx.BadRequest(c, "El contenido no puede estar vacío")
		case errors.Is(err, db.ErrNoteTitleTooLong):
			httpx.BadRequest(c, noteTitleTooLongMessage)
		default:
			log.Printf("notes: create error: %v", err)
			httpx.ServerError(c, "Error al crear nota")
		}
		return
	}

	httpx.Created(c, gin.H{"note": note}, "Nota creada")
}

// UpdateNote updates the title and content of a note. Only the owner can update.
func UpdateNote(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	noteID := strings.TrimSpace(c.Param("id"))
	if _, err := uuid.Parse(noteID); err != nil {
		httpx.BadRequest(c, "ID de nota inválido")
		return
	}

	var req noteRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.BadRequest(c, "Payload inválido")
		return
	}

	note, err := db.UpdateNote(c.Request.Context(), noteID, authData.ID, req.Title, req.Content)
	if err != nil {
		switch {
		case errors.Is(err, db.ErrNoteContentEmpty):
			httpx.BadRequest(c, "El contenido no puede estar vacío")
		case errors.Is(err, db.ErrNoteTitleTooLong):
			httpx.BadRequest(c, noteTitleTooLongMessage)
		case errors.Is(err, db.ErrNoteNotFound):
			httpx.NotFound(c, "Nota no encontrada")
		default:
			log.Printf("notes: update error: %v", err)
			httpx.ServerError(c, "Error al actualizar nota")
		}
		return
	}

	httpx.OK(c, gin.H{"note": note}, "Nota actualizada")
}

// DeleteNote deletes a note. Only the owner can delete.
func DeleteNote(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}

	noteID := strings.TrimSpace(c.Param("id"))
	if _, err := uuid.Parse(noteID); err != nil {
		httpx.BadRequest(c, "ID de nota inválido")
		return
	}

	err = db.DeleteNote(c.Request.Context(), noteID, authData.ID)
	if err != nil {
		if errors.Is(err, db.ErrNoteNotFound) {
			httpx.NotFound(c, "Nota no encontrada")
			return
		}
		log.Printf("notes: delete error: %v", err)
		httpx.ServerError(c, "Error al eliminar nota")
		return
	}

	httpx.OK(c, gin.H{"id": noteID}, "Nota eliminada")
}

// parseNoteDate parses an optional YYYY-MM-DD date string in local time.
// Empty string returns today.
func parseNoteDate(s string) (time.Time, error) {
	if s == "" {
		return time.Now(), nil
	}
	t, err := time.ParseInLocation("2006-01-02", s, time.Local)
	if err != nil {
		return time.Time{}, err
	}
	return t, nil
}
