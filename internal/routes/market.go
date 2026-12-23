package routes

import (
	"errors"
	"fmt"
	"log"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/vladwithcode/tasktracker/internal/auth"
	"github.com/vladwithcode/tasktracker/internal/db"
	"github.com/vladwithcode/tasktracker/internal/httpx"
)

const (
	maxTicketItems        = 200
	maxTicketPackages     = 1000
	maxTicketSize         = 1_000_000
	maxTicketCents        = 100_000_000
	maxMarketNameLength   = 120
	maxProductCategoryLen = 60
	minTicketDate         = "2000-01-01"
)

type storeRequest struct {
	Name     string `json:"name"`
	Archived bool   `json:"archived"`
}

type productRequest struct {
	Name     string `json:"name"`
	Unit     string `json:"unit"`
	Category string `json:"category"`
	Archived bool   `json:"archived"`
}

// productAmountRequest names a product, by ID or as a new one, and how much of it.
type productAmountRequest struct {
	ProductID  string          `json:"product_id"`
	NewProduct *productRequest `json:"new_product"`
	Packages   int             `json:"packages"`
	Size       int             `json:"size"`
}

type ticketItemRequest struct {
	productAmountRequest
	TotalCents int  `json:"total_cents"`
	IsOffer    bool `json:"is_offer"`
}

type ticketRequest struct {
	StoreID      string              `json:"store_id"`
	NewStoreName string              `json:"new_store_name"`
	Kind         string              `json:"kind"`
	Date         string              `json:"date"`
	Items        []ticketItemRequest `json:"items"`
}

func registerMarketRoutes(router *gin.RouterGroup) {
	router.GET("/market/catalog", GetMarketCatalog)
	router.PUT("/market/stores/:id", UpdateStore)
	router.DELETE("/market/stores/:id", DeleteStore)
	router.GET("/market/products/:id/prices", GetProductPrices)
	router.PUT("/market/products/:id", UpdateProduct)
	router.DELETE("/market/products/:id", DeleteProduct)
	router.GET("/market/tickets", GetTickets)
	router.GET("/market/tickets/:id", GetTicket)
	router.PUT("/market/tickets/:id", SaveTicket)
	router.DELETE("/market/tickets/:id", DeleteTicket)
}

// GetMarketCatalog lists the user's stores and products, archived ones included.
func GetMarketCatalog(c *gin.Context) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return
	}
	catalog, err := db.GetMarketCatalog(c.Request.Context(), authData.ID)
	if err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, catalog, "Catálogo obtenido")
}

func UpdateStore(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	var req storeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.BadRequest(c, "Payload inválido")
		return
	}
	name, err := marketName(req.Name, "la tienda")
	if err != nil {
		rejectMarketInput(c, err)
		return
	}
	if err := db.UpdateStore(c.Request.Context(), id, userID, db.StoreInput{Name: name, Archived: req.Archived}); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": id}, "Tienda actualizada")
}

func DeleteStore(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	if err := db.DeleteStore(c.Request.Context(), id, userID); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": id}, "Tienda eliminada")
}

// GetProductPrices returns a product with its price history and what each
// store charges now.
func GetProductPrices(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	prices, err := db.GetProductPrices(c.Request.Context(), id, userID)
	if err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, prices, "Precios obtenidos")
}

func UpdateProduct(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	var req productRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.BadRequest(c, "Payload inválido")
		return
	}
	input, err := req.input()
	if err != nil {
		rejectMarketInput(c, err)
		return
	}
	if err := db.UpdateProduct(c.Request.Context(), id, userID, input); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": id}, "Producto actualizado")
}

func DeleteProduct(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	if err := db.DeleteProduct(c.Request.Context(), id, userID); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": id}, "Producto eliminado")
}

// GetTickets lists tickets with their products.
// Query: ?from=YYYY-MM-DD&to=YYYY-MM-DD (defaults to the last 7 days).
func GetTickets(c *gin.Context) {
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
	tickets, err := db.GetTickets(c.Request.Context(), authData.ID, from, to)
	if err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"tickets": tickets}, "Tickets obtenidos")
}

func GetTicket(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	sendTicket(c, id, userID, "Ticket obtenido")
}

// SaveTicket creates or replaces a ticket. The client chooses its ID, so
// sending the same ticket twice never saves it twice.
func SaveTicket(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	var req ticketRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.BadRequest(c, "Payload inválido")
		return
	}
	input, err := req.input()
	if err != nil {
		rejectMarketInput(c, err)
		return
	}
	if err := db.SaveTicket(c.Request.Context(), id, userID, input); err != nil {
		rejectMarket(c, err)
		return
	}
	sendTicket(c, id, userID, "Ticket guardado")
}

func DeleteTicket(c *gin.Context) {
	id, userID, ok := marketTarget(c)
	if !ok {
		return
	}
	if err := db.DeleteTicket(c.Request.Context(), id, userID); err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": id}, "Ticket eliminado")
}

func sendTicket(c *gin.Context, id string, userID string, message string) {
	ticket, err := db.GetTicket(c.Request.Context(), id, userID)
	if err != nil {
		rejectMarket(c, err)
		return
	}
	httpx.OK(c, gin.H{"ticket": ticket}, message)
}

// marketTarget reads the row in the URL and the signed-in user. It answers the
// request itself when one of them is missing.
func marketTarget(c *gin.Context) (id string, userID string, ok bool) {
	authData, err := auth.GetAuth(c)
	if err != nil {
		httpx.Unauthorized(c, "No autorizado")
		return "", "", false
	}
	parsed, err := uuid.Parse(strings.TrimSpace(c.Param("id")))
	if err != nil {
		httpx.BadRequest(c, "ID inválido")
		return "", "", false
	}
	return parsed.String(), authData.ID, true
}

func (req ticketRequest) input() (db.TicketInput, error) {
	input := db.TicketInput{Kind: req.Kind, Date: req.Date}

	if req.StoreID != "" {
		storeID, err := uuid.Parse(req.StoreID)
		if err != nil {
			return input, errors.New("La tienda no es válida")
		}
		input.StoreID = storeID.String()
	} else {
		name, err := marketName(req.NewStoreName, "la tienda")
		if err != nil {
			return input, err
		}
		input.NewStoreName = name
	}

	if req.Kind != db.TicketKindPurchase && req.Kind != db.TicketKindPriceCheck {
		return input, errors.New("El tipo de ticket no es válido")
	}
	if _, err := time.Parse(time.DateOnly, req.Date); err != nil || req.Date < minTicketDate {
		return input, errors.New("La fecha no es válida")
	}
	if req.Date > time.Now().In(time.Local).Format(time.DateOnly) {
		return input, errors.New("La fecha no puede ser futura")
	}
	if len(req.Items) == 0 {
		return input, errors.New("Agrega al menos un producto")
	}
	if len(req.Items) > maxTicketItems {
		return input, fmt.Errorf("Un ticket admite hasta %d productos", maxTicketItems)
	}

	input.Items = make([]db.TicketItemInput, len(req.Items))
	for i, item := range req.Items {
		parsed, err := item.input()
		if err != nil {
			return input, fmt.Errorf("Producto %d: %w", i+1, err)
		}
		input.Items[i] = parsed
	}
	return input, nil
}

func (req ticketItemRequest) input() (db.TicketItemInput, error) {
	input, err := req.productAmountRequest.input()
	if err != nil {
		return input, err
	}
	if req.TotalCents < 1 || req.TotalCents > maxTicketCents {
		return input, errors.New("el importe no es válido")
	}
	input.TotalCents = req.TotalCents
	input.IsOffer = req.IsOffer
	return input, nil
}

func (req productAmountRequest) input() (db.TicketItemInput, error) {
	input := db.TicketItemInput{Packages: req.Packages, Size: req.Size}
	switch {
	case req.ProductID != "":
		productID, err := uuid.Parse(req.ProductID)
		if err != nil {
			return input, errors.New("no es válido")
		}
		input.ProductID = productID.String()
	case req.NewProduct != nil:
		product, err := req.NewProduct.input()
		if err != nil {
			return input, err
		}
		input.NewProduct = product
	default:
		return input, errors.New("elige un producto")
	}

	switch {
	case req.Packages < 1 || req.Packages > maxTicketPackages:
		return input, errors.New("la cantidad no es válida")
	case req.Size < 1 || req.Size > maxTicketSize:
		return input, errors.New("el contenido no es válido")
	}
	return input, nil
}

func (req productRequest) input() (db.ProductInput, error) {
	input := db.ProductInput{Unit: req.Unit, Category: collapseSpaces(req.Category), Archived: req.Archived}
	name, err := marketName(req.Name, "el producto")
	if err != nil {
		return input, err
	}
	input.Name = name
	if req.Unit != "g" && req.Unit != "ml" && req.Unit != "piece" {
		return input, errors.New("La unidad no es válida")
	}
	if utf8.RuneCountInString(input.Category) > maxProductCategoryLen {
		return input, fmt.Errorf("La categoría admite hasta %d caracteres", maxProductCategoryLen)
	}
	return input, nil
}

func marketName(value string, owner string) (string, error) {
	name := collapseSpaces(value)
	if name == "" {
		return "", fmt.Errorf("Escribe el nombre de %s", owner)
	}
	if utf8.RuneCountInString(name) > maxMarketNameLength {
		return "", fmt.Errorf("El nombre admite hasta %d caracteres", maxMarketNameLength)
	}
	return name, nil
}

func collapseSpaces(value string) string {
	return strings.Join(strings.Fields(value), " ")
}

func rejectMarketInput(c *gin.Context, err error) {
	httpx.Unprocessable(c, nil, "validation_error", err.Error())
}

func rejectMarket(c *gin.Context, err error) {
	var unitMismatch *db.ProductUnitMismatchError
	switch {
	case errors.As(err, &unitMismatch):
		httpx.Conflict(c, "product_unit_mismatch", fmt.Sprintf("Ya tienes «%s» con otra unidad. Elígelo de la lista", unitMismatch.Name))
	case errors.Is(err, db.ErrStoreNotFound):
		httpx.NotFound(c, "Tienda no encontrada")
	case errors.Is(err, db.ErrProductNotFound):
		httpx.NotFound(c, "Producto no encontrado")
	case errors.Is(err, db.ErrShoppingItemNotFound):
		httpx.NotFound(c, "El producto ya no está en tu lista")
	case errors.Is(err, db.ErrTicketNotFound):
		httpx.NotFound(c, "Ticket no encontrado")
	case errors.Is(err, db.ErrMarketNameTaken):
		httpx.Conflict(c, "name_taken", "Ya tienes otro registro con ese nombre")
	case errors.Is(err, db.ErrMarketInUse):
		httpx.Conflict(c, "in_use", "Tiene tickets guardados. Archívalo en vez de eliminarlo")
	case errors.Is(err, db.ErrProductUnitLocked):
		httpx.Conflict(c, "unit_locked", "La unidad no puede cambiar porque el producto ya tiene precios o está en tu lista")
	default:
		log.Printf("market: %v", err)
		httpx.ServerError(c, "Error inesperado")
	}
}
