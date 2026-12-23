# TaskTracker data model

## Compatibility strategy

The current schema keeps legacy columns for backward compatibility and adds canonical columns for new code. New backend and frontend code must read business state from the canonical columns. Legacy columns are written only as mirrors while the app still needs compatibility with older queries or payloads.

Do not rename or drop legacy columns in feature work. A later cleanup migration can remove them after all code paths and deployments are confirmed to use only canonical fields.

## `schedule_tasks`

| Purpose | Column | Type | Rule |
| --- | --- | --- | --- |
| Legacy priority | `priority` | `integer` | Do not use in new code. Kept as a compatibility mirror. |
| Canonical priority | `priority_level` | `schedule_priority` enum | Use this as source of truth. Values: `urgent`, `high`, `medium`, `low`. |
| Legacy schedule status | `status` | `varchar` | Do not use in new code. Kept as a compatibility mirror. |
| Canonical schedule status | `status_level` | `schedule_status` enum | Use this as source of truth. Values: `active`, `paused`, `cancelled`. |

Other canonical schedule fields added for the domain model:

- `is_required`
- `schedule_start_time`
- `schedule_end_time`
- `duration_minutes`
- `target_count`
- `frequency`
- `frequency_config`
- `category`
- `created_by`

## `tasks`

| Purpose | Column | Type | Rule |
| --- | --- | --- | --- |
| Legacy task status | `status` | `varchar` | Do not use in new code. Kept as a compatibility mirror. |
| Canonical task status | `status_level` | `task_status` enum | Use this as source of truth. Values: `pending`, `in_progress`, `completed`, `skipped`, `failed`. |

`tasks` intentionally has no priority column. If task priority is needed, join through `tasks.schedule_task_id = schedule_tasks.id` and read `schedule_tasks.priority_level`.

Other canonical task fields added for the domain model:

- `actual_start`
- `actual_end`
- `current_count`
- `target_count`
- `notes`

## `task_completions`

`task_completions` is the append-only completion history table for metrics and history. It stores:

- `task_id`
- `user_id`
- `completed_at`
- `actual_start`
- `actual_end`
- `count`
- `notes`

The table has database triggers that reject `UPDATE` and `DELETE`, so completed task history is immutable. The only exception is deleting the whole account.

## `stores`, `products`, `tickets` and `ticket_items`

A ticket is one visit to a store on one day. `kind` says whether it was a
`purchase`, which counts as an expense, or a `price_check`: prices seen
without buying.

- Money is a whole number of cents (MXN). `ticket_items.total_cents` is what
  the whole line cost, as receipts print it.
- `ticket_items.size` is the content of one package, a whole number of the
  product's `unit`: `g`, `ml` or `piece`. The unit price is
  `total_cents / (packages * size)`. A product with prices cannot change its
  unit, because every saved size depends on it.
- `market_name_key(name)` makes names unique per user ignoring case, accents
  and extra spaces. `nameKey` in `frontend/src/lib/market.ts` follows the same
  rule; change both together.
- Clients choose the ID of a ticket and save it with `PUT`, so sending one
  again after a lost response never saves it twice.
- Stores and products with tickets are archived, not deleted.
- The foreign keys include `user_id`, so a ticket cannot point to the rows of
  another account.
- The current price of a product in a store is its newest regular price for
  each package size (`currentPricesQuery`). An offer only counts when there is
  no regular price. The app never recommends offers or prices older than 90
  days (`frontend/src/lib/marketPrices.ts`).

## `shopping_list_items`

One list per user, with each product at most once. Saving a new purchase takes
its products off the list if they were checked. Editing a purchase or saving a
`price_check` does not.

## Deleting an account

`DeleteUser` in `internal/db/user.go` removes the account and everything it owns in one transaction. It names the account in `app.deleted_user`, which lets the trigger above delete that account's completions and no others.

- Routines that the account created for other people stay with them; `created_by` changes to their owner.
- A new table that points to `users` needs `ON DELETE CASCADE`, or a step in `DeleteUser`. `TestDeleteUserCoversEveryReference` fails otherwise.
- The last superadmin cannot be deleted.

## `character_models`

The 3D model that a superadmin assigned to an account, stored as the GLB file itself. `user_id` is the primary key, so an account has at most one. An account without a row uses the default character, which the frontend ships. Deleting the account deletes its model. See [`character-models.md`](character-models.md).

## Backups

Users download their routines, tasks, completions, notes, stores, products, tickets and shopping list as one gzipped JSON file and restore it later (`/api/v1/backup/export`, `/preview`, `/restore`). Stats are not stored: they are recomputed from tasks and completions.

- Restore only adds missing rows. It never changes or deletes existing ones, so a cancelled routine stays cancelled.
- Every row is written under the signed-in user. An ID that belongs to another account is replaced by one derived from the user, so restoring twice adds nothing.
- Stores and products are also matched by name. When a product with the same name has another unit, the restored one is saved as `name (unit)`, because its sizes would be wrong otherwise.
- A new column in these tables must be added to `internal/db/backup.go`; `TestBackupKnowsEveryColumn` fails until it is.
- Raise `SchemaVersion` in `internal/backup/file.go` when older app versions could no longer restore the file correctly.
- Passwords, sessions, sharing, push subscriptions, character models and the Google Drive connection are left out.

## Notes

`title` is optional: an empty string means the note has none. It is one line of at most 120 characters. `PUT /api/v1/notes/:id` keeps the current title when the request does not send one.

`/api/v1/notes/export` downloads a zip with one `.txt` per note, in a folder per creation day (`2026-12-23/09-30 Title.txt`). `from` and `to` limit it to those days, both included; without them it holds every note. It cannot be restored; that is what backups are for.

## `google_drive_connections`

The Google Drive that an account saves its backups to, at most one per account. `refresh_token` is encrypted with `DRIVE_TOKEN_KEY`; never store or log the plain value. `next_backup_at` is when the scheduler makes the next automatic backup; `backup_problem` is what the user was told while they fail. See [`google-drive.md`](google-drive.md).

## Synchronization rules

Synchronization is currently handled in repository/database write logic, not by database triggers:

- `internal/db/schedule.go`
  - `CreateScheduleTask` writes both `priority` and `priority_level`.
  - `CreateScheduleTask` writes both `status` and `status_level`.
  - `UpdateScheduleTask` mirrors canonical priority/status into the legacy columns.
  - `SetScheduleTaskStatus` mirrors canonical schedule status into legacy `status`.
- `internal/db/tasks.go`
  - Task inserts write both `status` and `status_level`.
  - `UpdateTask` mirrors canonical task status into legacy `status`.

Reads for new code use canonical fields:

- `scheduleSelectSQL` selects `priority_level` and `status_level`.
- `taskSelectSQL` selects `status_level`.
- `detailed_tasks` exposes `status` and `priority` as view aliases backed by `tasks.status_level` and `schedule_tasks.priority_level`.

## Future cleanup plan

Do a cleanup only after the app is stable on the canonical columns:

1. Verify no production code reads `schedule_tasks.priority`, `schedule_tasks.status`, or `tasks.status`.
2. Add observability or tests around create/update flows to prove canonical columns are complete.
3. Stop writing legacy mirrors in repository/database write logic.
4. Create a dedicated cleanup migration to drop legacy columns or rename canonical columns, depending on the final API contract.
5. Update this document and all API documentation in the same cleanup PR.
