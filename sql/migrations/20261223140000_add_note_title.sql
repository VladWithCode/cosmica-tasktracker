-- +goose Up
-- Optional: an empty title means the note has none.
ALTER TABLE notes
    ADD COLUMN title TEXT NOT NULL DEFAULT '' CHECK (char_length(title) <= 120);

-- +goose Down
ALTER TABLE notes DROP COLUMN title;
