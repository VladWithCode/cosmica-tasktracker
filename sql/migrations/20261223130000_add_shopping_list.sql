-- +goose Up
-- One list per user, with each product at most once. packages and size mean
-- the same as in ticket_items. Checked products wait to be registered.
CREATE TABLE shopping_list_items (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID NOT NULL,
    packages INTEGER NOT NULL CHECK (packages BETWEEN 1 AND 1000),
    size INTEGER NOT NULL CHECK (size BETWEEN 1 AND 1000000),
    checked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, product_id),
    FOREIGN KEY (user_id, product_id) REFERENCES products (user_id, id) ON DELETE CASCADE
);

-- +goose Down
DROP TABLE shopping_list_items;
