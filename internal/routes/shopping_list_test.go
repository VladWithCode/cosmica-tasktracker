package routes

import (
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/vladwithcode/tasktracker/internal/db"
)

func listItem(name string, unit string, packages int, size int) gin.H {
	return gin.H{"new_product": gin.H{"name": name, "unit": unit}, "packages": packages, "size": size}
}

func shoppingList(t *testing.T, router *gin.Engine, cookie *http.Cookie) db.ShoppingList {
	t.Helper()
	return readMarket[db.ShoppingList](t, requestMarket(t, router, cookie, http.MethodGet, "list", nil, http.StatusOK))
}

func TestShoppingList(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, _ := registerBackupUser(t, router, "list")
	other, _ := registerBackupUser(t, router, "listother")
	saveTicket(t, router, cookie, uuid.NewString(), ticketPayload("Walmart", "2026-12-01",
		newItem("Leche", "ml", 1, 1000, 2800), newItem("Jamón", "g", 1, 250, 5000)))

	add := func(payload gin.H, want int) {
		t.Helper()
		requestMarket(t, router, cookie, http.MethodPost, "list", payload, want)
	}
	add(listItem("leche", "ml", 1, 1000), http.StatusOK)
	add(listItem("Pan", "piece", 1, 6), http.StatusOK)
	add(listItem("Leche", "ml", 2, 1500), http.StatusOK)
	add(listItem("Leche", "g", 1, 1), http.StatusConflict)
	add(listItem("Queso", "g", 1, 0), http.StatusUnprocessableEntity)
	add(gin.H{"product_id": uuid.NewString(), "packages": 1, "size": 1}, http.StatusNotFound)

	list := shoppingList(t, router, cookie)
	if len(list.Items) != 2 || list.Items[0].ProductName != "Leche" || list.Items[0].Packages != 2 || list.Items[0].Size != 1500 {
		t.Fatalf("items = %+v", list.Items)
	}
	if len(list.Prices) != 1 || list.Prices[0].TotalCents != 2800 {
		t.Fatalf("prices = %+v, want only those of listed products", list.Prices)
	}

	bread := list.Items[1].ProductID
	requestMarket(t, router, cookie, http.MethodPut, "products/"+bread, gin.H{"name": "Pan", "unit": "g"}, http.StatusConflict)
	requestMarket(t, router, other, http.MethodPut, "list/"+bread, gin.H{"checked": true}, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodDelete, "list/"+bread, nil, http.StatusNotFound)
	requestMarket(t, router, other, http.MethodPost, "list", gin.H{"product_id": bread, "packages": 1, "size": 1}, http.StatusNotFound)
	if others := shoppingList(t, router, other); len(others.Items) != 0 {
		t.Fatalf("other user sees %+v", others)
	}
	requestMarket(t, router, cookie, http.MethodDelete, "list/"+bread, nil, http.StatusOK)
	requestMarket(t, router, cookie, http.MethodDelete, "list/"+bread, nil, http.StatusNotFound)
}

func TestNewPurchaseClearsCheckedProducts(t *testing.T) {
	router := setupAuthRouteTest(t)
	cookie, _ := registerBackupUser(t, router, "listbuy")
	for _, name := range []string{"Leche", "Pan", "Queso"} {
		requestMarket(t, router, cookie, http.MethodPost, "list", listItem(name, "piece", 1, 1), http.StatusOK)
	}
	ids := map[string]string{}
	for _, item := range shoppingList(t, router, cookie).Items {
		ids[item.ProductName] = item.ProductID
	}
	check := func(name string) {
		t.Helper()
		requestMarket(t, router, cookie, http.MethodPut, "list/"+ids[name], gin.H{"checked": true}, http.StatusOK)
	}
	expect := func(step string, want ...string) {
		t.Helper()
		items := shoppingList(t, router, cookie).Items
		if len(items) != len(want) {
			t.Fatalf("%s: items = %+v, want %v", step, items, want)
		}
		for i, name := range want {
			if items[i].ProductName != name {
				t.Fatalf("%s: items = %+v, want %v", step, items, want)
			}
		}
	}
	check("Leche")
	check("Queso")

	purchase := ticketPayload("Oxxo", "2026-12-01", knownItem(ids["Leche"], 1, 2800), knownItem(ids["Pan"], 1, 1500))
	seen := ticketPayload("Oxxo", "2026-12-01", knownItem(ids["Leche"], 1, 2800))
	seen["kind"] = "price_check"
	saveTicket(t, router, cookie, uuid.NewString(), seen)
	expect("prices only", "Leche", "Pan", "Queso")

	id := uuid.NewString()
	saveTicket(t, router, cookie, id, purchase)
	expect("purchase", "Pan", "Queso")

	check("Pan")
	saveTicket(t, router, cookie, id, purchase)
	expect("editing an old purchase", "Pan", "Queso")
}
