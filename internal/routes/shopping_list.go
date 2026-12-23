package routes

import (
	"fmt"

	"github.com/gin-gonic/gin"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/httpx"
)

type checkShoppingItemRequest struct {
	Checked bool `json:"checked"`
}

// The :id in these routes is the product: it can only be once on the list.
func registerShoppingListRoutes(router *gin.RouterGroup) {
	router.GET("/market/list", GetShoppingList)
	router.POST("/market/list", AddShoppingItem)
	router.PUT("/market/list/:id", CheckShoppingItem)
	router.DELETE("/market/list/:id", DeleteShoppingItem)
}

func GetShoppingList(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}
	list, err := db.GetShoppingList(c.Request.Context(), authData.ID)
	if err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, list, "Lista obtenida")
}

func AddShoppingItem(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}
	var req productAmountRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.BadRequest(c, "Payload inválido")
		return
	}
	item, err := req.input()
	if err != nil {
		rejectMarketInput(c, fmt.Errorf("Producto: %w", err))
		return
	}
	if err := db.AddShoppingItem(c.Request.Context(), authData.ID, item); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, nil, "Producto agregado a la lista")
}

func CheckShoppingItem(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	var req checkShoppingItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.BadRequest(c, "Payload inválido")
		return
	}
	if err := db.CheckShoppingItem(c.Request.Context(), id, userID, req.Checked); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": id}, "Lista actualizada")
}

func DeleteShoppingItem(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	if err := db.DeleteShoppingItem(c.Request.Context(), id, userID); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": id}, "Producto quitado de la lista")
}
