package routes

import (
	"encoding/json"
	"fmt"
	"net/http"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/vladwithcode/tasktracker/internal/db"
)

func newItem(name string, unit string, packages int, size int, totalCents int) gin.H {
	return gin.H{
		"new_product": gin.H{"name": name, "unit": unit},
		"packages":    packages, "size": size, "total_cents": totalCents,
	}
}

func knownItem(productID string, size int, totalCents int) gin.H {
	return gin.H{"product_id": productID, "packages": 1, "size": size, "total_cents": totalCents}
}

func ticketPayload(store string, date string, items ...gin.H) gin.H {
	return gin.H{"new_store_name": store, "kind": "purchase", "date": date, "items": items}
}

func requestMarket(t *testing.T, router *gin.Engine, cookie *http.Cookie, method string, path string, payload any, want int) string {
	t.Helper()
	status, body, _, _ := performJSONPayload(router, method, "/api/v1/market/"+path, payload, []*http.Cookie{cookie})
	if status != want {
		t.Fatalf("%s %s = %d %s, want %d", method, path, status, body, want)
	}
	return body
}

func readMarket[T any](t *testing.T, body string) T {
	t.Helper()
	var response struct {
		Data T `json:"data"`
	}
	if err := json.Unmarshal([]byte(body), &response); err != nil {
		t.Fatal(err)
	}
	return response.Data
}

func saveTicket(t *testing.T, router *gin.Engine, cookie *http.Cookie, id string, payload gin.H) db.Ticket {
	t.Helper()
	body := requestMarket(t, router, cookie, http.MethodPut, "tickets/"+id, payload, http.StatusOK)
	return readMarket[struct{ Ticket db.Ticket }](t, body).Ticket
}

func marketCatalog(t *testing.T, router *gin.Engine, cookie *http.Cookie) db.MarketCatalog {
	t.Helper()
	return readMarket[db.MarketCatalog](t, requestMarket(t, router, cookie, http.MethodGet, "catalog", nil, http.StatusOK))
}

func TestTicketCreatesAndReusesStoresAndProducts(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, _ := registerBackupUser(t, router, "market")

	first := saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Súper  Ñandú ", "2026-12-01",
		newItem("Café Olé", "g", 1, 500, 12050), newItem("Leche", "ml", 2, 1500, 7800)))
	if first.TotalCents != 19850 || first.Store.Name != "Súper Ñandú" || first.Date != "2026-12-01" || len(first.Items) != 2 {
		t.Fatalf("ticket = %+v", first)
	}

	second := saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("SUPER ÑANDU", "2026-12-05",
		newItem("cafe ole", "g", 1, 250, 6500), newItem("CAFÉ OLÉ", "g", 1, 1000, 20000)))
	if second.Store.ID != first.Store.ID || second.Items[0].ProductID != first.Items[0].ProductID || second.Items[1].ProductID != first.Items[0].ProductID {
		t.Fatalf("names were not matched: %+v", second)
	}

	catalog := marketCatalog(t, router, cookie)
	if len(catalog.Stores) != 1 || len(catalog.Products) != 2 || !catalog.Stores[0].InUse {
		t.Fatalf("catalog = %+v", catalog)
	}
	if last := catalog.Products[0].LastSize; last == nil || *last != 250 {
		t.Fatalf("last size = %v, want the first line of the newest ticket", last)
	}
}

func TestSavingTicketAgainReplacesIt(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, _ := registerBackupUser(t, router, "replace")
	id := uuid.NewString()

	saveTicket(t, router, cookie, id, ticketPayload("Soriana", "2026-12-01",
		newItem("Pan", "piece", 1, 1, 1500), newItem("Leche", "ml", 1, 1000, 2800)))
	saved := saveTicket(t, router, cookie, id, ticketPayload("Soriana", "2026-12-02", newItem("Pan", "piece", 1, 1, 1700)))
	if len(saved.Items) != 1 || saved.TotalCents != 1700 || saved.Date != "2026-12-02" {
		t.Fatalf("ticket = %+v", saved)
	}

	list := func(query string) []db.Ticket {
		body := requestMarket(t, router, cookie, http.MethodGet, "tickets?"+query, nil, http.StatusOK)
		return readMarket[struct{ Tickets []db.Ticket }](t, body).Tickets
	}
	if tickets := list("from=2026-12-01&to=2026-12-31"); len(tickets) != 1 || tickets[0].ID != id {
		t.Fatalf("tickets = %+v", tickets)
	}
	if tickets := list("from=2026-12-03&to=2026-12-31"); len(tickets) != 0 {
		t.Fatalf("tickets outside the range = %+v", tickets)
	}

	requestMarket(t, router, cookie, http.MethodDelete, "tickets/"+id, nil, http.StatusOK)
	requestMarket(t, router, cookie, http.MethodGet, "tickets/"+id, nil, http.StatusNotFound)
}

func TestRejectedTicketSavesNothing(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, _ := registerBackupUser(t, router, "reject")
	tomorrow := time.Now().AddDate(0, 0, 1).Format(time.DateOnly)
	good := newItem("Pan", "piece", 1, 1, 1500)

	for name, payload := range map[string]gin.H{
		"no products":   ticketPayload("Soriana", "2026-12-01"),
		"future date":   ticketPayload("Soriana", tomorrow, good),
		"bad date":      ticketPayload("Soriana", "2026-02-30", good),
		"no store":      ticketPayload("  ", "2026-12-01", good),
		"no price":      ticketPayload("Soriana", "2026-12-01", good, newItem("Leche", "ml", 1, 1000, 0)),
		"no size":       ticketPayload("Soriana", "2026-12-01", newItem("Leche", "ml", 1, 0, 2800)),
		"unknown unit":  ticketPayload("Soriana", "2026-12-01", newItem("Leche", "oz", 1, 10, 2800)),
		"no item":       ticketPayload("Soriana", "2026-12-01", gin.H{"packages": 1, "size": 1, "total_cents": 1}),
		"unknown kind":  {"new_store_name": "Soriana", "kind": "gift", "date": "2026-12-01", "items": []gin.H{good}},
		"long category": ticketPayload("Soriana", "2026-12-01", gin.H{"new_product": gin.H{"name": "Pan", "unit": "piece", "category": strings.Repeat("a", 61)}, "packages": 1, "size": 1, "total_cents": 1}),
	} {
		t.Run(name, func(t *testing.T) {
			requestMarket(t, router, cookie, http.MethodPut, "tickets/"+uuid.NewString(), payload, http.StatusUnprocessableEntity)
		})
	}

	requestMarket(t, router, cookie, http.MethodPut, "tickets/"+uuid.NewString(),
		ticketPayload("Soriana", "2026-12-01", good, knownItem(uuid.NewString(), 1, 100)), http.StatusNotFound)
	requestMarket(t, router, cookie, http.MethodPut, "tickets/"+uuid.NewString(),
		ticketPayload("Soriana", "2026-12-01", good, newItem("pan", "g", 1, 500, 100)), http.StatusConflict)

	if catalog := marketCatalog(t, router, cookie); len(catalog.Stores)+len(catalog.Products) != 0 {
		t.Fatalf("rejected tickets left data: %+v", catalog)
	}
}

func TestMarketIsPrivate(t *testing.T) {
	router := setupAuthRouteTest(t)
	owner, _ := registerBackupUser(t, router, "owner")
	other, _ := registerBackupUser(t, router, "other")
	ticket := saveTicket(t, router, owner, uuid.NewString(), ticketPayload("Soriana", "2026-12-01", newItem("Pan", "piece", 1, 1, 1500)))
	storeID, productID := ticket.Store.ID, ticket.Items[0].ProductID

	requestMarket(t, router, other, http.MethodGet, "tickets/"+ticket.ID, nil, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodDelete, "tickets/"+ticket.ID, nil, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodDelete, "stores/"+storeID, nil, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodDelete, "products/"+productID, nil, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodPut, "stores/"+storeID, gin.H{"name": "Mía"}, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodPut, "products/"+productID, gin.H{"name": "Mío", "unit": "piece"}, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodPut, "tickets/"+ticket.ID, ticketPayload("Mía", "2026-12-01", newItem("Mío", "piece", 1, 1, 100)), http.StatusNotFound)
	requestMarket(t, router, other, http.MethodPut, "tickets/"+uuid.NewString(), ticketPayload("Mía", "2026-12-01", knownItem(productID, 1, 100)), http.StatusNotFound)
	requestMarket(t, router, other, http.MethodPut, "tickets/"+uuid.NewString(),
		gin.H{"store_id": storeID, "kind": "purchase", "date": "2026-12-01", "items": []gin.H{newItem("Mío", "piece", 1, 1, 100)}}, http.StatusNotFound)

	if catalog := marketCatalog(t, router, other); len(catalog.Stores)+len(catalog.Products) != 0 {
		t.Fatalf("other user sees %+v", catalog)
	}
	body := requestMarket(t, router, owner, http.MethodGet, "tickets/"+ticket.ID, nil, http.StatusOK)
	if after := readMarket[struct{ Ticket db.Ticket }](t, body).Ticket; after.Store.Name != "Soriana" || after.TotalCents != 1500 {
		t.Fatalf("ticket changed: %+v", after)
	}
}

func TestEditStoresAndProducts(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, _ := registerBackupUser(t, router, "edit")
	ticket := saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Soriana", "2026-12-01",
		newItem("Pan", "piece", 1, 1, 1500), newItem("Leche", "ml", 1, 1000, 2800)))
	store, bread := "stores/"+ticket.Store.ID, "products/"+ticket.Items[0].ProductID

	requestMarket(t, router, cookie, http.MethodPut, bread, gin.H{"name": "LECHE", "unit": "piece"}, http.StatusConflict)
	requestMarket(t, router, cookie, http.MethodPut, bread, gin.H{"name": "Pan", "unit": "g"}, http.StatusConflict)
	requestMarket(t, router, cookie, http.MethodDelete, bread, nil, http.StatusConflict)
	requestMarket(t, router, cookie, http.MethodDelete, store, nil, http.StatusConflict)

	requestMarket(t, router, cookie, http.MethodPut, bread, gin.H{"name": "Pan dulce", "unit": "piece", "category": "Panadería", "archived": true}, http.StatusOK)
	requestMarket(t, router, cookie, http.MethodPut, store, gin.H{"name": "Soriana Centro", "archived": true}, http.StatusOK)
	catalog := marketCatalog(t, router, cookie)
	if product := catalog.Products[1]; product.Name != "Pan dulce" || product.Category != "Panadería" || !product.Archived || !catalog.Stores[0].Archived {
		t.Fatalf("catalog = %+v", catalog)
	}

	saveTicket(t, router, cookie, ticket.ID, ticketPayload("soriana centro", "2026-12-01", newItem("pan dulce", "piece", 1, 1, 1500)))
	catalog = marketCatalog(t, router, cookie)
	if catalog.Products[1].Archived || catalog.Stores[0].Archived {
		t.Fatalf("using an archived name again should bring it back: %+v", catalog)
	}

	milk := "products/" + ticket.Items[1].ProductID
	requestMarket(t, router, cookie, http.MethodPut, milk, gin.H{"name": "Leche", "unit": "g"}, http.StatusOK)
	requestMarket(t, router, cookie, http.MethodDelete, milk, nil, http.StatusOK)
}

func TestProductPrices(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, _ := registerBackupUser(t, router, "prices")
	other, _ := registerBackupUser(t, router, "pricesother")
	offer := func(size int, totalCents int) gin.H {
		item := newItem("Leche", "ml", 1, size, totalCents)
		item["is_offer"] = true
		return item
	}
	first := saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Walmart", "2026-10-01",
		newItem("Leche", "ml", 1, 1000, 2500), newItem("Leche", "ml", 1, 1500, 3600)))
	saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Walmart", "2026-11-01", newItem("Leche", "ml", 1, 1000, 2800)))
	saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Walmart", "2026-12-01", offer(1000, 1900)))
	saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Oxxo", "2026-12-02", offer(1000, 2000)))
	closed := saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Cerrada", "2026-12-03", newItem("Leche", "ml", 1, 1000, 1000)))
	requestMarket(t, router, cookie, http.MethodPut, "stores/"+closed.Store.ID, gin.H{"name": "Cerrada", "archived": true}, http.StatusOK)

	path := "products/" + first.Items[0].ProductID + "/prices"
	prices := readMarket[db.ProductPrices](t, requestMarket(t, router, cookie, http.MethodGet, path, nil, http.StatusOK))
	if len(prices.History) != 6 || prices.History[0].StoreName != "Cerrada" || prices.Product.Name != "Leche" {
		t.Fatalf("history = %+v", prices.History)
	}
	current := map[string]int{}
	for _, price := range prices.Current {
		current[fmt.Sprintf("%s %d", price.StoreName, price.Size)] = price.TotalCents
	}
	if want := map[string]int{"Walmart 1000": 2800, "Walmart 1500": 3600, "Oxxo 1000": 2000}; !reflect.DeepEqual(current, want) {
		t.Fatalf("current prices = %v, want %v", current, want)
	}
	requestMarket(t, router, other, http.MethodGet, path, nil, http.StatusNotFound)
}

func TestBackupRestoreMatchesMarketNames(t *testing.T) {
	router := setupAuthRouteTest(t)
	source, _ := registerBackupUser(t, router, "msource")
	target, _ := registerBackupUser(t, router, "mtarget")
	saveTicket(t, router, source, uuid.NewString(), ticketPayload("Walmart", "2026-12-01",
		newItem("Leche", "ml", 1, 1000, 2800), newItem("Jamón", "g", 1, 250, 5500)))
	saveTicket(t, router, target, uuid.NewString(), ticketPayload("WALMART", "2026-12-02",
		newItem("leche", "ml", 1, 1500, 3900), newItem("jamon", "piece", 1, 1, 6000)))
	content := exportBackup(t, router, source)

	want := db.BackupRestoreResult{
		Stores: db.BackupCount{Existing: 1}, Products: db.BackupCount{New: 1, Existing: 1}, Tickets: db.BackupCount{New: 1},
	}
	if got := sendBackup(t, router, "restore", content, target); got != want {
		t.Fatalf("restore = %+v, want %+v", got, want)
	}
	catalog := marketCatalog(t, router, target)
	if len(catalog.Stores) != 1 || len(catalog.Products) != 3 || catalog.Products[1].Name != "Jamón (g)" {
		t.Fatalf("catalog = %+v", catalog)
	}

	again := db.BackupRestoreResult{
		Stores: db.BackupCount{Existing: 1}, Products: db.BackupCount{Existing: 2}, Tickets: db.BackupCount{Existing: 1},
	}
	if got := sendBackup(t, router, "restore", content, target); got != again {
		t.Fatalf("second restore = %+v, want %+v", got, again)
	}
}
