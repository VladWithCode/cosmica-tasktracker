-- +goose Up
-- +goose StatementBegin
-- The completion history stays append-only, except for an account that is being
-- deleted: DeleteUser names it in app.deleted_user for its own transaction.
CREATE OR REPLACE FUNCTION prevent_task_completion_mutation()
RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' AND current_setting('app.deleted_user', true) = OLD.user_id::text THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'task_completions is append-only';
END;
$$ LANGUAGE plpgsql;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION prevent_task_completion_mutation()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'task_completions is append-only';
END;
$$ LANGUAGE plpgsql;
-- +goose StatementEnd
