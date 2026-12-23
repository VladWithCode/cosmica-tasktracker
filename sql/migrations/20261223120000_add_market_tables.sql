-- +goose Up
-- +goose StatementBegin
-- "Café  Olé" and "cafe ole" are the same name. Ñ stays a letter of its own.
CREATE FUNCTION market_name_key(name TEXT) RETURNS TEXT AS $$
    SELECT translate(
        lower(btrim(regexp_replace(normalize(name, NFC), '\s+', ' ', 'g'))),
        'áéíóúüÁÉÍÓÚÜÑ',
        'aeiouuaeiouuñ'
    );
$$ LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE;
-- +goose StatementEnd

CREATE TABLE stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 120),
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, id)
);

CREATE UNIQUE INDEX stores_user_name_unique ON stores (user_id, market_name_key(name));

CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 120),
    unit TEXT NOT NULL CHECK (unit IN ('g', 'ml', 'piece')),
    category TEXT NOT NULL DEFAULT '' CHECK (char_length(category) <= 60),
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, id)
);

CREATE UNIQUE INDEX products_user_name_unique ON products (user_id, market_name_key(name));

-- The composite keys stop a ticket from pointing to rows of another account.
-- Deleting an account deletes the rows of all four tables directly from users,
-- and NO ACTION checks these keys only after that. RESTRICT, or lines that go
-- only through their ticket, would block it.
CREATE TABLE tickets (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    store_id UUID NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('purchase', 'price_check')),
    date DATE NOT NULL CHECK (date BETWEEN '2000-01-01' AND '2100-12-31'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, id),
    FOREIGN KEY (user_id, store_id) REFERENCES stores (user_id, id)
);

CREATE INDEX tickets_user_date_idx ON tickets (user_id, date DESC);
CREATE INDEX tickets_store_idx ON tickets (user_id, store_id);

-- size is the content of one package in the unit of the product, and
-- total_cents is what the whole line cost.
CREATE TABLE ticket_items (
    ticket_id UUID NOT NULL,
    position INTEGER NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID NOT NULL,
    packages INTEGER NOT NULL CHECK (packages BETWEEN 1 AND 1000),
    size INTEGER NOT NULL CHECK (size BETWEEN 1 AND 1000000),
    total_cents INTEGER NOT NULL CHECK (total_cents BETWEEN 1 AND 100000000),
    is_offer BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (ticket_id, position),
    FOREIGN KEY (user_id, ticket_id) REFERENCES tickets (user_id, id) ON DELETE CASCADE,
    FOREIGN KEY (user_id, product_id) REFERENCES products (user_id, id)
);

CREATE INDEX ticket_items_product_idx ON ticket_items (user_id, product_id);

CREATE TRIGGER set_stores_updated_at
    BEFORE UPDATE ON stores
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_tickets_updated_at
    BEFORE UPDATE ON tickets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- +goose Down
DROP TABLE ticket_items;
DROP TABLE tickets;
DROP TABLE products;
DROP TABLE stores;
DROP FUNCTION market_name_key(TEXT);
