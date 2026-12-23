package routes

import (
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/httpx"
	usersvc "github.com/vladwithcode/tasktracker/internal/users"
)

type deleteAccountRequest struct {
	Password string `json:"password" binding:"required"`
}

func registerUserRoutes(router *gin.RouterGroup) {
	router.GET("/profile", GetProfile)
	router.PUT("/profile", UpdateProfile)
	router.DELETE("/profile", DeleteOwnAccount)

	// Admin routes
	router.Use(auth.RequireAccessLevel(auth.AccessLevelAdmin))
	{
		router.POST("/users", CreateUser)
		router.PUT("/users/:id", UpdateUser)
		router.DELETE("/users/:id", DeleteUser)
	}

	// SuperAdmin routes
	router.Use(auth.RequireAccessLevel(auth.AccessLevelSuperAdmin))
	{
		router.POST("/admin", CreateAdmin)
		router.GET("/system", GetSystemInfo)
	}
}

func GetProfile(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.ServerError(c, "Error inesperado")
		return
	}

	service := usersvc.NewService(usersvc.NewRepository())
	profile, err := service.GetProfile(c.Request.Context(), authData.ID)
	if err != nil {
		if errors.Is(err, usersvc.ErrNotFound) {
			httpx.NotFound(c, "Usuario no encontrado")
			return
		}
		httpx.ServerError(c, "Error inesperado")
		log.Printf("failed to get user: %v\n", err)
		return
	}

	httpx.OK(c, gin.H{"profile": profile}, "Perfil recuperado")
}

func UpdateProfile(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.ServerError(c, "Error inesperado")
		log.Printf("failed to get auth: %v\n", err)
		return
	}

	var updateReq usersvc.UpdateProfileInput

	if err := c.ShouldBindJSON(&updateReq); err != nil {
		httpx.BadRequest(c, "Información inválida")
		log.Printf("failed to bind json: %v\n", err)
		return
	}

	service := usersvc.NewService(usersvc.NewRepository())
	profile, err := service.UpdateProfile(c.Request.Context(), authData.ID, updateReq)
	if err != nil {
		var validationError *auth.ValidationError
		if errors.As(err, &validationError) {
			httpx.Unprocessable(c, gin.H{"fields": validationError.Fields}, "validation_error", validationError.Message)
			return
		}
		if errors.Is(err, auth.ErrEmailTaken) {
			httpx.Conflict(c, "email_taken", "El correo ya está registrado")
			return
		}
		if errors.Is(err, usersvc.ErrNotFound) {
			httpx.NotFound(c, "Usuario no encontrado")
			return
		}
		httpx.ServerError(c, "Error inesperado")
		log.Printf("failed to update user: %v\n", err)
		return
	}

	httpx.OK(c, gin.H{"profile": profile}, "Perfil actualizado")
}

func DeleteOwnAccount(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.ServerError(c, "Error inesperado")
		return
	}

	var request deleteAccountRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		httpx.BadRequest(c, "Escribe tu contraseña")
		return
	}

	service := usersvc.NewService(usersvc.NewRepository())
	if err := service.DeleteOwnAccount(c.Request.Context(), authData.ID, request.Password); err != nil {
		rejectAccountDeletion(c, err)
		return
	}

	clearAuthCookie(c)
	clearRefreshCookie(c)
	httpx.OK(c, nil, "Cuenta eliminada")
}

func rejectAccountDeletion(c *gin.Context, err error) {
	switch {
	case errors.Is(err, usersvc.ErrNotFound):
		httpx.NotFound(c, "Usuario no encontrado")
	case errors.Is(err, usersvc.ErrForbidden):
		httpx.Forbidden(c, "No tienes permisos para borrar este usuario")
	case errors.Is(err, usersvc.ErrWrongPassword):
		httpx.ErrorCode(c, http.StatusBadRequest, "wrong_password", "La contraseña es incorrecta")
	case errors.Is(err, usersvc.ErrLastSuperAdmin):
		httpx.Conflict(c, "last_superadmin", "Es la única cuenta de superadministrador, así que no se puede eliminar")
	default:
		log.Printf("failed to delete account: %v", err)
		httpx.ServerError(c, "No se pudo eliminar la cuenta")
	}
}

// Admin routes
func CreateUser(c *gin.Context) {
	user := db.User{}

	if err := c.ShouldBindJSON(&user); err != nil {
		httpx.BadRequest(c, "Información inválida")
		log.Printf("failed to bind json: %v\n", err)
		return
	}

	service := usersvc.NewService(usersvc.NewRepository())
	profile, err := service.CreateUser(c.Request.Context(), &user, db.RoleUser)
	if err != nil {
		httpx.ServerError(c, "Error inesperado")
		log.Printf("failed to create user: %v\n", err)
		return
	}

	httpx.Created(c, gin.H{"user": profile}, "Usuario creado")
}

// UpdateUser is intentionally left unimplemented. The endpoint is reserved
// for the future admin user-management feature, but the previous stub returned
// 200 OK with no actual update which was misleading. Clients (today only the
// admin role can hit this route) should treat 501 as "not yet available".
func UpdateUser(c *gin.Context) {
	httpx.ErrorCode(
		c,
		http.StatusNotImplemented,
		"not_implemented",
		"Actualización administrativa de usuarios aún no implementada",
	)
}

func DeleteUser(c *gin.Context) {
	userID := c.Param("id")

	sessionAuth, err := auth.GetAuth(c)
	if err != nil {
		httpx.ServerError(c, "Error inesperado")
		return
	}

	service := usersvc.NewService(usersvc.NewRepository())
	isSameUser, err := service.DeleteUser(c.Request.Context(), sessionAuth, userID)
	if err != nil {
		rejectAccountDeletion(c, err)
		return
	}

	// Logout if deleting current user
	if isSameUser {
		clearAuthCookie(c)
		clearRefreshCookie(c)
	}

	httpx.OK(c, gin.H{}, "Usuario borrado")
}

// SuperAdmin routes
func CreateAdmin(c *gin.Context) {
	httpx.OK(c, gin.H{}, "Admin created")
}

func GetSystemInfo(c *gin.Context) {
	httpx.OK(c, gin.H{}, "System info")
}
