package db

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	TicketKindPurchase = "purchase"
	// TicketKindPriceCheck records prices seen in a store without buying.
	TicketKindPriceCheck = "price_check"
)

var (
	ErrStoreNotFound   = errors.New("store not found")
	ErrProductNotFound = errors.New("product not found")
	ErrTicketNotFound  = errors.New("ticket not found")
	// ErrMarketNameTaken is returned when another store or product of the user
	// has the same name, ignoring case and accents.
	ErrMarketNameTaken = errors.New("name already in use")
	// ErrMarketInUse is returned when a store or product with tickets would be deleted.
	ErrMarketInUse = errors.New("has tickets")
	// ErrProductUnitLocked is returned when changing the unit would change the
	// meaning of the sizes already saved.
	ErrProductUnitLocked = errors.New("product unit is locked by its saved sizes")
)

// ProductUnitMismatchError is returned when a new product matches an existing
// one that is measured in another unit.
type ProductUnitMismatchError struct {
	Name string
}

func (e *ProductUnitMismatchError) Error() string {
	return fmt.Sprintf("product %q exists with another unit", e.Name)
}

type Store struct {
	ID       string `db:"id" json:"id"`
	Name     string `db:"name" json:"name"`
	Archived bool   `db:"archived" json:"archived"`
	InUse    bool   `db:"in_use" json:"in_use"`
}

type Product struct {
	ID       string `db:"id" json:"id"`
	Name     string `db:"name" json:"name"`
	Unit     string `db:"unit" json:"unit"`
	Category string `db:"category" json:"category"`
	Archived bool   `db:"archived" json:"archived"`
	// LastSize is nil while the product has no prices.
	LastSize *int `db:"last_size" json:"last_size"`
}

type MarketCatalog struct {
	Stores   []Store   `json:"stores"`
	Products []Product `json:"products"`
}

// ProductPrice is one line of a ticket seen from its product.
type ProductPrice struct {
	TicketID   string `db:"ticket_id" json:"ticket_id"`
	ProductID  string `db:"product_id" json:"product_id"`
	StoreID    string `db:"store_id" json:"store_id"`
	StoreName  string `db:"store_name" json:"store_name"`
	Kind       string `db:"kind" json:"kind"`
	Date       string `db:"date" json:"date"`
	Packages   int    `db:"packages" json:"packages"`
	Size       int    `db:"size" json:"size"`
	TotalCents int    `db:"total_cents" json:"total_cents"`
	IsOffer    bool   `db:"is_offer" json:"is_offer"`
}

type ProductPrices struct {
	Product Product `json:"product"`
	// History has every price, newest first.
	History []ProductPrice `json:"history"`
	// Current has what each store charges now. See currentPricesQuery.
	Current []ProductPrice `json:"current"`
}

type StoreInput struct {
	Name     string
	Archived bool
}

type ProductInput struct {
	Name     string
	Unit     string
	Category string
	Archived bool
}

type TicketStore struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type TicketItem struct {
	ProductID   string `json:"product_id"`
	ProductName string `json:"product_name"`
	Unit        string `json:"unit"`
	Category    string `json:"category"`
	Packages    int    `json:"packages"`
	// Size is the content of one package, in the unit of the product.
	Size       int  `json:"size"`
	TotalCents int  `json:"total_cents"`
	IsOffer    bool `json:"is_offer"`
}

type Ticket struct {
	ID         string       `json:"id"`
	Store      TicketStore  `json:"store"`
	Kind       string       `json:"kind"`
	Date       string       `json:"date"`
	TotalCents int          `json:"total_cents"`
	Items      []TicketItem `json:"items"`
	CreatedAt  time.Time    `json:"created_at"`
	UpdatedAt  time.Time    `json:"updated_at"`
}

// TicketItemInput names an existing product by ID, or a new one by its fields.
type TicketItemInput struct {
	ProductID  string
	NewProduct ProductInput
	Packages   int
	Size       int
	TotalCents int
	IsOffer    bool
}

// TicketInput names an existing store by ID, or a new one by name.
type TicketInput struct {
	StoreID      string
	NewStoreName string
	Kind         string
	Date         string
	Items        []TicketItemInput
}

func GetMarketCatalog(ctx context.Context, userID string) (*MarketCatalog, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	catalog := &MarketCatalog{}
	rows, err := conn.Query(ctx,
		`SELECT s.id, s.name, s.archived_at IS NOT NULL AS archived,
			EXISTS (SELECT 1 FROM tickets t WHERE t.user_id = s.user_id AND t.store_id = s.id) AS in_use
		FROM stores s
		WHERE s.user_id = $1
		ORDER BY market_name_key(s.name)`,
		userID,
	)
	if err != nil {
		return nil, err
	}
	if catalog.Stores, err = pgx.CollectRows(rows, pgx.RowToStructByName[Store]); err != nil {
		return nil, err
	}

	rows, err = conn.Query(ctx, productsQuery+`ORDER BY market_name_key(p.name)`, userID)
	if err != nil {
		return nil, err
	}
	if catalog.Products, err = pgx.CollectRows(rows, pgx.RowToStructByName[Product]); err != nil {
		return nil, err
	}
	return catalog, nil
}

const productsQuery = `SELECT p.id, p.name, p.unit, p.category, p.archived_at IS NOT NULL AS archived, last.size AS last_size
	FROM products p
	LEFT JOIN LATERAL (
		SELECT i.size
		FROM ticket_items i
		JOIN tickets t ON t.id = i.ticket_id
		WHERE i.user_id = p.user_id AND i.product_id = p.id
		ORDER BY t.date DESC, t.created_at DESC, i.position
		LIMIT 1
	) last ON TRUE
	WHERE p.user_id = $1 `

const productPriceColumns = `i.ticket_id, i.product_id, s.id AS store_id, s.name AS store_name, t.kind,
		to_char(t.date, 'YYYY-MM-DD') AS date, i.packages, i.size, i.total_cents, i.is_offer
	FROM ticket_items i
	JOIN tickets t ON t.id = i.ticket_id
	JOIN stores s ON s.id = t.store_id
	WHERE i.user_id = $1 `

// currentPricesQuery keeps the newest price of each product, store and package
// size. An offer only counts when that store has no regular price for the size,
// and archived stores are left out.
const currentPricesQuery = `SELECT DISTINCT ON (i.product_id, s.id, i.size) ` + productPriceColumns + `
		AND i.product_id = ANY($2::uuid[]) AND s.archived_at IS NULL
	ORDER BY i.product_id, s.id, i.size, i.is_offer, t.date DESC, t.created_at DESC, i.position`

func GetProductPrices(ctx context.Context, productID string, userID string) (*ProductPrices, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	prices := &ProductPrices{}
	rows, err := conn.Query(ctx, productsQuery+`AND p.id = $2`, userID, productID)
	if err != nil {
		return nil, err
	}
	prices.Product, err = pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Product])
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrProductNotFound
	}
	if err != nil {
		return nil, err
	}

	rows, err = conn.Query(ctx, `SELECT `+productPriceColumns+`AND i.product_id = $2
		ORDER BY t.date DESC, t.created_at DESC, i.position`, userID, productID)
	if err != nil {
		return nil, err
	}
	if prices.History, err = pgx.CollectRows(rows, pgx.RowToStructByName[ProductPrice]); err != nil {
		return nil, err
	}
	prices.Current, err = currentPrices(ctx, conn, userID, []string{productID})
	return prices, err
}

func currentPrices(ctx context.Context, conn *pgxpool.Conn, userID string, productIDs []string) ([]ProductPrice, error) {
	rows, err := conn.Query(ctx, currentPricesQuery, userID, productIDs)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[ProductPrice])
}

func UpdateStore(ctx context.Context, storeID string, userID string, input StoreInput) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	cmd, err := conn.Exec(ctx,
		`UPDATE stores
		SET name = $3, archived_at = CASE WHEN $4 THEN COALESCE(archived_at, now()) END
		WHERE id = $1 AND user_id = $2`,
		storeID, userID, input.Name, input.Archived,
	)
	if err != nil {
		return marketWriteError(err)
	}
	if cmd.RowsAffected() == 0 {
		return ErrStoreNotFound
	}
	return nil
}

func UpdateProduct(ctx context.Context, productID string, userID string, input ProductInput) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	// FOR UPDATE also waits for tickets being saved with this product.
	var currentUnit string
	err = tx.QueryRow(ctx,
		`SELECT unit FROM products WHERE id = $1 AND user_id = $2 FOR UPDATE`,
		productID, userID,
	).Scan(&currentUnit)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrProductNotFound
	}
	if err != nil {
		return err
	}
	if input.Unit != currentUnit {
		var hasSizes bool
		if err := tx.QueryRow(ctx,
			`SELECT EXISTS (SELECT 1 FROM ticket_items WHERE product_id = $1 AND user_id = $2)
				OR EXISTS (SELECT 1 FROM shopping_list_items WHERE product_id = $1 AND user_id = $2)`,
			productID, userID,
		).Scan(&hasSizes); err != nil {
			return err
		}
		if hasSizes {
			return ErrProductUnitLocked
		}
	}

	if _, err := tx.Exec(ctx,
		`UPDATE products
		SET name = $3, unit = $4, category = $5,
			archived_at = CASE WHEN $6 THEN COALESCE(archived_at, now()) END
		WHERE id = $1 AND user_id = $2`,
		productID, userID, input.Name, input.Unit, input.Category, input.Archived,
	); err != nil {
		return marketWriteError(err)
	}
	return tx.Commit(ctx)
}

func DeleteStore(ctx context.Context, storeID string, userID string) error {
	return deleteMarketRow(ctx, `DELETE FROM stores WHERE id = $1 AND user_id = $2`, storeID, userID, ErrStoreNotFound)
}

func DeleteProduct(ctx context.Context, productID string, userID string) error {
	return deleteMarketRow(ctx, `DELETE FROM products WHERE id = $1 AND user_id = $2`, productID, userID, ErrProductNotFound)
}

func DeleteTicket(ctx context.Context, ticketID string, userID string) error {
	return deleteMarketRow(ctx, `DELETE FROM tickets WHERE id = $1 AND user_id = $2`, ticketID, userID, ErrTicketNotFound)
}

func deleteMarketRow(ctx context.Context, query string, id string, userID string, notFound error) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	cmd, err := conn.Exec(ctx, query, id, userID)
	if err != nil {
		return marketWriteError(err)
	}
	if cmd.RowsAffected() == 0 {
		return notFound
	}
	return nil
}

func marketWriteError(err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505":
			return ErrMarketNameTaken
		case "23503":
			return ErrMarketInUse
		}
	}
	return err
}

const ticketsQuery = `SELECT t.id, s.id, s.name, t.kind, to_char(t.date, 'YYYY-MM-DD'), t.created_at, t.updated_at,
		p.id, p.name, p.unit, p.category, i.packages, i.size, i.total_cents, i.is_offer
	FROM tickets t
	JOIN stores s ON s.id = t.store_id
	JOIN ticket_items i ON i.ticket_id = t.id
	JOIN products p ON p.id = i.product_id
	WHERE t.user_id = $1 `

// GetTickets lists the tickets of an inclusive range of days, newest first.
func GetTickets(ctx context.Context, userID string, from time.Time, to time.Time) ([]Ticket, error) {
	return queryTickets(ctx,
		ticketsQuery+`AND t.date BETWEEN $2::date AND $3::date
			ORDER BY t.date DESC, t.created_at DESC, t.id, i.position`,
		userID, from.Format(time.DateOnly), to.Format(time.DateOnly),
	)
}

func GetTicket(ctx context.Context, ticketID string, userID string) (*Ticket, error) {
	tickets, err := queryTickets(ctx, ticketsQuery+`AND t.id = $2 ORDER BY i.position`, userID, ticketID)
	if err != nil {
		return nil, err
	}
	if len(tickets) == 0 {
		return nil, ErrTicketNotFound
	}
	return &tickets[0], nil
}

func queryTickets(ctx context.Context, query string, args ...any) ([]Ticket, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	rows, err := conn.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	tickets := []Ticket{}
	var (
		ticket Ticket
		item   TicketItem
	)
	_, err = pgx.ForEachRow(rows, []any{
		&ticket.ID, &ticket.Store.ID, &ticket.Store.Name, &ticket.Kind, &ticket.Date, &ticket.CreatedAt, &ticket.UpdatedAt,
		&item.ProductID, &item.ProductName, &item.Unit, &item.Category, &item.Packages, &item.Size, &item.TotalCents, &item.IsOffer,
	}, func() error {
		if len(tickets) == 0 || tickets[len(tickets)-1].ID != ticket.ID {
			tickets = append(tickets, ticket)
		}
		current := &tickets[len(tickets)-1]
		current.Items = append(current.Items, item)
		current.TotalCents += item.TotalCents
		return nil
	})
	return tickets, err
}

// SaveTicket creates the ticket or replaces the one with the same ID, so a
// client that lost the response can send it again. Its new store and products
// are saved with it, or not at all. A new purchase also takes the products it
// has off the shopping list, if they were checked.
func SaveTicket(ctx context.Context, ticketID string, userID string, input TicketInput) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	storeID, err := resolveTicketStore(ctx, tx, userID, input)
	if err != nil {
		return err
	}
	productIDs, err := resolveTicketProducts(ctx, tx, userID, input.Items)
	if err != nil {
		return err
	}

	var isNew bool
	err = tx.QueryRow(ctx,
		`INSERT INTO tickets (id, user_id, store_id, kind, date)
		VALUES ($1, $2, $3, $4, $5::text::date)
		ON CONFLICT (id) DO UPDATE
			SET store_id = EXCLUDED.store_id, kind = EXCLUDED.kind, date = EXCLUDED.date
			WHERE tickets.user_id = EXCLUDED.user_id
		RETURNING xmax = 0`,
		ticketID, userID, storeID, input.Kind, input.Date,
	).Scan(&isNew)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrTicketNotFound
	}
	if err != nil {
		return err
	}

	batch := &pgx.Batch{}
	batch.Queue(`DELETE FROM ticket_items WHERE ticket_id = $1 AND user_id = $2`, ticketID, userID)
	for i, item := range input.Items {
		queueTicketItem(batch, ticketID, i, userID, productIDs[i], item.Packages, item.Size, item.TotalCents, item.IsOffer)
	}
	if isNew && input.Kind == TicketKindPurchase {
		batch.Queue(
			`DELETE FROM shopping_list_items WHERE user_id = $1 AND checked AND product_id = ANY($2::uuid[])`,
			userID, productIDs,
		)
	}
	if err := tx.SendBatch(ctx, batch).Close(); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func queueTicketItem(batch *pgx.Batch, ticketID string, position int, userID string, productID string, packages int, size int, totalCents int, isOffer bool) {
	batch.Queue(
		`INSERT INTO ticket_items (ticket_id, position, user_id, product_id, packages, size, total_cents, is_offer)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		ticketID, position, userID, productID, packages, size, totalCents, isOffer,
	)
}

// A new name that already exists means that store, back from the archive if needed.
func resolveTicketStore(ctx context.Context, tx pgx.Tx, userID string, input TicketInput) (string, error) {
	var storeID string
	if input.StoreID == "" {
		err := tx.QueryRow(ctx,
			`INSERT INTO stores (user_id, name) VALUES ($1, $2)
			ON CONFLICT (user_id, market_name_key(name)) DO UPDATE SET archived_at = NULL
			RETURNING id`,
			userID, input.NewStoreName,
		).Scan(&storeID)
		return storeID, err
	}

	err := tx.QueryRow(ctx,
		`SELECT id FROM stores WHERE id = $1 AND user_id = $2 FOR KEY SHARE`,
		input.StoreID, userID,
	).Scan(&storeID)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrStoreNotFound
	}
	return storeID, err
}

func resolveTicketProducts(ctx context.Context, tx pgx.Tx, userID string, items []TicketItemInput) ([]string, error) {
	ids := make([]string, len(items))
	existing := map[string]bool{}
	for i, item := range items {
		if item.ProductID != "" {
			ids[i] = item.ProductID
			existing[item.ProductID] = true
			continue
		}
		var unit string
		if err := tx.QueryRow(ctx,
			`INSERT INTO products (user_id, name, unit, category) VALUES ($1, $2, $3, $4)
			ON CONFLICT (user_id, market_name_key(name)) DO UPDATE SET archived_at = NULL
			RETURNING id, unit`,
			userID, item.NewProduct.Name, item.NewProduct.Unit, item.NewProduct.Category,
		).Scan(&ids[i], &unit); err != nil {
			return nil, err
		}
		if unit != item.NewProduct.Unit {
			return nil, &ProductUnitMismatchError{Name: item.NewProduct.Name}
		}
	}

	wanted := make([]string, 0, len(existing))
	for id := range existing {
		wanted = append(wanted, id)
	}
	rows, err := tx.Query(ctx,
		`SELECT id FROM products WHERE user_id = $1 AND id = ANY($2::uuid[]) FOR KEY SHARE`,
		userID, wanted,
	)
	if err != nil {
		return nil, err
	}
	found, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, err
	}
	if len(found) != len(existing) {
		return nil, ErrProductNotFound
	}
	return ids, nil
}
