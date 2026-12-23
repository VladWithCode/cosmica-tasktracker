package db

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

func exportBackupMarket(ctx context.Context, tx pgx.Tx, userID string, data *BackupData) error {
	var err error
	if data.Stores, err = collectBackupRows[BackupStore](ctx, tx, `SELECT id, name, archived_at, created_at, updated_at
		FROM stores
		WHERE user_id = $1
		ORDER BY created_at, id`, userID); err != nil {
		return fmt.Errorf("export stores: %w", err)
	}
	if data.Products, err = collectBackupRows[BackupProduct](ctx, tx, `SELECT id, name, unit, category, archived_at, created_at, updated_at
		FROM products
		WHERE user_id = $1
		ORDER BY created_at, id`, userID); err != nil {
		return fmt.Errorf("export products: %w", err)
	}
	if data.Tickets, err = collectBackupRows[BackupTicket](ctx, tx, `SELECT
			t.id,
			t.store_id,
			t.kind,
			to_char(t.date, 'YYYY-MM-DD') AS date,
			t.created_at,
			t.updated_at,
			json_agg(json_build_object(
				'product_id', i.product_id,
				'packages', i.packages,
				'size', i.size,
				'total_cents', i.total_cents,
				'is_offer', i.is_offer
			) ORDER BY i.position) AS items
		FROM tickets t
		JOIN ticket_items i ON i.ticket_id = t.id
		WHERE t.user_id = $1
		GROUP BY t.id
		ORDER BY t.date, t.created_at, t.id`, userID); err != nil {
		return fmt.Errorf("export tickets: %w", err)
	}
	if data.ShoppingList, err = collectBackupRows[BackupShoppingItem](ctx, tx, `SELECT product_id, packages, size, checked, created_at
		FROM shopping_list_items
		WHERE user_id = $1
		ORDER BY created_at, product_id`, userID); err != nil {
		return fmt.Errorf("export shopping list: %w", err)
	}
	return nil
}

func restoreBackupMarket(ctx context.Context, tx pgx.Tx, userID string, data *BackupData, result *BackupRestoreResult) error {
	storeIDs, err := restoreBackupStores(ctx, tx, userID, data.Stores, &result.Stores)
	if err != nil {
		return fmt.Errorf("stores: %w", err)
	}
	productIDs, err := restoreBackupProducts(ctx, tx, userID, data.Products, &result.Products)
	if err != nil {
		return fmt.Errorf("products: %w", err)
	}
	if err := restoreBackupTickets(ctx, tx, userID, data.Tickets, storeIDs, productIDs, &result.Tickets); err != nil {
		return fmt.Errorf("tickets: %w", err)
	}
	if err := restoreBackupShoppingList(ctx, tx, userID, data.ShoppingList, productIDs, &result.ShoppingList); err != nil {
		return fmt.Errorf("shopping list: %w", err)
	}
	return nil
}

// A store missing by ID is matched by name, because the account may have
// registered it again.
func restoreBackupStores(ctx context.Context, tx pgx.Tx, userID string, stores []BackupStore, count *BackupCount) (map[string]backupTarget, error) {
	ids := make([]string, len(stores))
	names := make([]string, len(stores))
	for i, store := range stores {
		ids[i], names[i] = store.ID, store.Name
	}
	targets, err := resolveBackupIDs(ctx, tx, "stores", userID, ids)
	if err != nil {
		return nil, err
	}
	keys, err := marketNameKeys(ctx, tx, names)
	if err != nil {
		return nil, err
	}
	rows, err := tx.Query(ctx, `SELECT market_name_key(name), id::text FROM stores WHERE user_id = $1`, userID)
	if err != nil {
		return nil, err
	}
	idByKey := map[string]string{}
	var key, id string
	if _, err := pgx.ForEachRow(rows, []any{&key, &id}, func() error {
		idByKey[key] = id
		return nil
	}); err != nil {
		return nil, err
	}

	batch := &pgx.Batch{}
	for i, store := range stores {
		target := targets[store.ID]
		if existingID, ok := idByKey[keys[i]]; ok && !target.exists {
			target = backupTarget{id: existingID, exists: true}
			targets[store.ID] = target
		}
		if target.exists {
			count.Existing++
			continue
		}
		count.New++
		batch.Queue(
			`INSERT INTO stores (id, user_id, name, archived_at, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6)`,
			target.id, userID, store.Name, store.ArchivedAt, store.CreatedAt, store.UpdatedAt,
		)
	}
	return targets, tx.SendBatch(ctx, batch).Close()
}

// restoreBackupProducts matches like restoreBackupStores, but only products
// measured in the same unit: the sizes of the tickets depend on it. When the
// name is taken by a product with another unit, the restored one carries its
// unit in the name.
func restoreBackupProducts(ctx context.Context, tx pgx.Tx, userID string, products []BackupProduct, count *BackupCount) (map[string]backupTarget, error) {
	namespace, err := uuid.Parse(userID)
	if err != nil {
		return nil, err
	}
	ids := make([]string, len(products))
	names := make([]string, len(products))
	namesWithUnit := make([]string, len(products))
	for i, product := range products {
		ids[i], names[i], namesWithUnit[i] = product.ID, product.Name, nameWithUnit(product)
	}
	targets, err := resolveBackupIDs(ctx, tx, "products", userID, ids)
	if err != nil {
		return nil, err
	}
	keys, err := marketNameKeys(ctx, tx, names)
	if err != nil {
		return nil, err
	}
	keysWithUnit, err := marketNameKeys(ctx, tx, namesWithUnit)
	if err != nil {
		return nil, err
	}

	rows, err := tx.Query(ctx, `SELECT market_name_key(name), id::text, unit FROM products WHERE user_id = $1`, userID)
	if err != nil {
		return nil, err
	}
	idByKey := map[string]string{}
	unitByID := map[string]string{}
	var key, id, unit string
	if _, err := pgx.ForEachRow(rows, []any{&key, &id, &unit}, func() error {
		idByKey[key] = id
		unitByID[id] = unit
		return nil
	}); err != nil {
		return nil, err
	}

	batch := &pgx.Batch{}
	for i, product := range products {
		target := targets[product.ID]
		if target.exists && unitByID[target.id] != product.Unit {
			target = backupTarget{id: uuid.NewSHA1(namespace, []byte(product.ID)).String()}
			target.exists = unitByID[target.id] == product.Unit
		}
		name := product.Name
		if !target.exists {
			existingID, taken := idByKey[keys[i]]
			if taken && unitByID[existingID] != product.Unit {
				name = namesWithUnit[i]
				existingID, taken = idByKey[keysWithUnit[i]]
			}
			if taken && unitByID[existingID] == product.Unit {
				target = backupTarget{id: existingID, exists: true}
			}
		}
		targets[product.ID] = target
		if target.exists {
			count.Existing++
			continue
		}
		count.New++
		batch.Queue(
			`INSERT INTO products (id, user_id, name, unit, category, archived_at, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
			target.id, userID, name, product.Unit, product.Category, product.ArchivedAt, product.CreatedAt, product.UpdatedAt,
		)
	}
	return targets, tx.SendBatch(ctx, batch).Close()
}

func nameWithUnit(product BackupProduct) string {
	const maxNameLength = 110
	name := []rune(product.Name)
	if len(name) > maxNameLength {
		name = name[:maxNameLength]
	}
	label := product.Unit
	if label == "piece" {
		label = "pieza"
	}
	return fmt.Sprintf("%s (%s)", string(name), label)
}

func marketNameKeys(ctx context.Context, tx pgx.Tx, names []string) ([]string, error) {
	rows, err := tx.Query(ctx,
		`SELECT market_name_key(name) FROM unnest($1::text[]) WITH ORDINALITY AS n(name, position) ORDER BY position`,
		names,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

func restoreBackupTickets(ctx context.Context, tx pgx.Tx, userID string, tickets []BackupTicket, storeIDs map[string]backupTarget, productIDs map[string]backupTarget, count *BackupCount) error {
	ids := make([]string, len(tickets))
	for i := range tickets {
		ids[i] = tickets[i].ID
	}
	targets, err := resolveBackupIDs(ctx, tx, "tickets", userID, ids)
	if err != nil {
		return err
	}

	batch := &pgx.Batch{}
	for _, ticket := range tickets {
		target := targets[ticket.ID]
		if target.exists {
			count.Existing++
			continue
		}
		count.New++
		batch.Queue(
			`INSERT INTO tickets (id, user_id, store_id, kind, date, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5::text::date, $6, $7)`,
			target.id, userID, storeIDs[ticket.StoreID].id, ticket.Kind, ticket.Date, ticket.CreatedAt, ticket.UpdatedAt,
		)
		for i, item := range ticket.Items {
			queueTicketItem(batch, target.id, i, userID, productIDs[item.ProductID].id, item.Packages, item.Size, item.TotalCents, item.IsOffer)
		}
	}
	return tx.SendBatch(ctx, batch).Close()
}

// The list has each product once, so the product itself says what is missing.
func restoreBackupShoppingList(ctx context.Context, tx pgx.Tx, userID string, items []BackupShoppingItem, productIDs map[string]backupTarget, count *BackupCount) error {
	for _, item := range items {
		cmd, err := tx.Exec(ctx,
			`INSERT INTO shopping_list_items (user_id, product_id, packages, size, checked, created_at)
			VALUES ($1, $2, $3, $4, $5, $6)
			ON CONFLICT (user_id, product_id) DO NOTHING`,
			userID, productIDs[item.ProductID].id, item.Packages, item.Size, item.Checked, item.CreatedAt,
		)
		if err != nil {
			return err
		}
		if cmd.RowsAffected() == 0 {
			count.Existing++
		} else {
			count.New++
		}
	}
	return nil
}
