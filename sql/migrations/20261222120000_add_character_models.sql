-- +goose Up
-- The 3D model that a superadmin assigned to an account. Accounts without a row use the default one.
CREATE TABLE character_models (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER set_character_models_updated_at
    BEFORE UPDATE ON character_models
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- +goose Down
DROP TABLE IF EXISTS character_models;
