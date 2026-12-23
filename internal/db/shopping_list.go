package db

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

var ErrShoppingItemNotFound = errors.New("shopping list item not found")

type ShoppingItem struct {
	ProductID   string `db:"product_id" json:"product_id"`
	ProductName string `db:"product_name" json:"product_name"`
	Unit        string `db:"unit" json:"unit"`
	Category    string `db:"category" json:"category"`
	Packages    int    `db:"packages" json:"packages"`
	Size        int    `db:"size" json:"size"`
	Checked     bool   `db:"checked" json:"checked"`
}

type ShoppingList struct {
	Items []ShoppingItem `json:"items"`
	// Prices has what each store charges now for the products of the list.
	Prices []ProductPrice `json:"prices"`
}

func GetShoppingList(ctx context.Context, userID string) (*ShoppingList, error) {
	conn, err := GetConn(ctx)
	if err != nil {
		return nil, err
	}
	defer conn.Release()

	rows, err := conn.Query(ctx,
		`SELECT l.product_id, p.name AS product_name, p.unit, p.category, l.packages, l.size, l.checked
		FROM shopping_list_items l
		JOIN products p ON p.id = l.product_id
		WHERE l.user_id = $1
		ORDER BY l.created_at, l.product_id`,
		userID,
	)
	if err != nil {
		return nil, err
	}
	list := &ShoppingList{}
	if list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[ShoppingItem]); err != nil {
		return nil, err
	}

	productIDs := make([]string, len(list.Items))
	for i, item := range list.Items {
		productIDs[i] = item.ProductID
	}
	list.Prices, err = currentPrices(ctx, conn, userID, productIDs)
	return list, err
}

// AddShoppingItem puts a product on the list, or replaces its amount when it
// is already there. A new product is created with it.
func AddShoppingItem(ctx context.Context, userID string, item TicketItemInput) error {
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

	productIDs, err := resolveTicketProducts(ctx, tx, userID, []TicketItemInput{item})
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO shopping_list_items (user_id, product_id, packages, size) VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id, product_id) DO UPDATE
			SET packages = EXCLUDED.packages, size = EXCLUDED.size, checked = FALSE`,
		userID, productIDs[0], item.Packages, item.Size,
	); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func CheckShoppingItem(ctx context.Context, productID string, userID string, checked bool) error {
	conn, err := GetConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Release()

	cmd, err := conn.Exec(ctx,
		`UPDATE shopping_list_items SET checked = $3 WHERE product_id = $1 AND user_id = $2`,
		productID, userID, checked,
	)
	if err != nil {
		return err
	}
	if cmd.RowsAffected() == 0 {
		return ErrShoppingItemNotFound
	}
	return nil
}

func DeleteShoppingItem(ctx context.Context, productID string, userID string) error {
	return deleteMarketRow(ctx,
		`DELETE FROM shopping_list_items WHERE product_id = $1 AND user_id = $2`,
		productID, userID, ErrShoppingItemNotFound,
	)
}
