# Handoff: features from the Apple redesign

For the agent working on `feat/redesign` (the System console look, plan in
`docs/redesign.md` on that branch).

While that branch was in progress, `main` received a full client rewrite
(plan: `docs/redesign-apple.md`) and a set of backend changes. This document
lists the **functionality** that work added, what `feat/redesign` lacks, and
which rules to keep when porting. It does not ask you to copy the Apple look.

Written 2026-12-21 from the code at `main` `4622e3d` and `feat/redesign`
`3d91c78`. Read any file named here without switching branches:

```sh
git show main:frontend/src/lib/tasks.ts
```

---

## 1. Read this first

1. **Do not merge `main` into `feat/redesign`.** `main` deleted the old client
   and wrote a new one. A trial merge gives 33 conflicts, 28 of them
   modify/delete, almost all in `frontend/`.
2. **Bring the backend over by cherry-pick** (section 2). It applies cleanly.
3. **Scope conflict to settle before porting features.** `docs/redesign.md`
   goal 8 says "No behavior changes", and its non-goals exclude new features
   and backend changes. Everything in sections 2 and 4 is outside that scope.
   Confirm with the owner which features are in, then update the goals and
   the decision log. This document does not record that approval.
4. **Three existing screens need fixes as soon as the new backend is in**, even
   if no feature is ported (section 3).
5. **Port behavior, not code.** The two clients have different data layers,
   types and components. The pure functions listed in section 6 are the
   exception: they can move with small type changes.

---

## 2. Backend changes

### How to get them

```sh
git cherry-pick 16f1e1b d49e3b2
```

| Commit | Content | Take it? |
| --- | --- | --- |
| `16f1e1b` | Push action titles in Spanish ("Ver tarea", "Completar") | Yes |
| `d49e3b2` | All API changes below, two migrations, tests | Yes |
| `2d269c4` | Push test title "Cosmica" | No. This branch already set "Cosmica Tasktracker" on the same line |
| `92b36bc` | Dockerfile: bun 1.2 to 1.4.2 | Optional, applies cleanly |
| `8387134` | CI: Node 20 to 22 for the frontend job | Optional, applies cleanly |

Tried in a throwaway clone of `feat/redesign`: both required commits applied
without conflicts, `internal/` and `sql/` then matched `main` except for that
one title line, and `go build`, `go vet` and `go test` passed. **The route
integration tests were skipped** because `DATABASE_URL` was not set. Run them
against a database after the cherry-pick; `internal/routes/backend_gaps_test.go`
covers the new behavior.

Then run the goose migrations:

- `20261102120000_add_task_schedule_overrides.sql`: nullable per-day columns on
  `tasks`, and a `detailed_tasks` view that prefers them over the routine.
- `20261102120100_add_dismissed_task_status.sql`: new enum value `dismissed`.
  Rolling back turns dismissed rows into `skipped`.

### API contract

**New task status `dismissed`** ("not today, on purpose")

- It is settled, like `completed`, `skipped` and `failed`: the server never
  overwrites it by inference, and reminders ignore it.
- It counts in the day's `total`, so it lowers the percentage and breaks a
  streak.
- Unknown statuses are now rejected.
- Progress, history and metrics responses include `dismissed`. Metrics also
  include `dismissal_rate`.

**`DELETE /tasks/:id`**: if the routine would generate the task again that day,
the server sets it to `dismissed` instead of deleting it. One-off tasks are
really deleted.

**`PUT /tasks/:id`**

- Without `apply_to_schedule`, changes to time, duration, priority, required and
  category are stored as overrides for that day only.
- With `apply_to_schedule: true`, the routine changes and that day's overrides
  are cleared.
- **Any field you send becomes an override, even if its value did not change.**
  Send changed fields only.
- An override cannot remove a value the routine has (for example, clear its
  start time for one day).
- `notes: ""` clears the note. Leave `notes` out to keep it.
- People with manage access may send `apply_to_schedule`.

**Shared owners**

- `owner_user_id` is accepted as a query parameter on `/tasks/progress`,
  `/tasks/history` and `/tasks/metrics`, as it already was on today, day and
  schedules. Needs view access.
- `POST /tasks` accepts `owner_user_id` in the body. Needs create access.
- Missing access returns 403 with code `sharing_permission_denied`.
- Managers can now update, pause, resume and cancel the owner's routines.

**New endpoints**

- `GET /schedules/:id/history?from&to` returns `history` with `entries[]`
  (`task_id`, `date`, `status_level`, `current_count`, `target_count`,
  `completed_at`), totals per status, `percentage`, `current_streak` and
  `best_streak`. Streaks count occurrences of the routine, not calendar days.
  An occurrence still open today or later neither extends nor breaks a streak.
- `PUT /sharing/grants/:id` with `{ "access_level": "view" | "manage" | "ping_only" }`
  returns the updated `grant`.

**More data in existing responses**

- Feed items (today and day) add `category` and `frequency_config`. Task detail
  adds `frequencyConfig`.
- `PUT /profile` validates like register: 422 `validation_error` with
  `data.fields`, or 409 `email_taken`.

---

## 3. Fixes this branch needs with the new backend

These are problems in the current `feat/redesign` client, found by reading the
code. They were not reproduced in a running app.

| File | Problem | Fix |
| --- | --- | --- |
| `pages/TaskDetailPage.tsx` (`submitTaskUpdate`) | Sends every form field on each save. Editing only the status would store time, duration, priority and required as overrides, so later routine edits would not reach that day | Send only the fields that differ from the original |
| `types/task.ts` | `TaskStatus` has no `dismissed`. Stats types have no `dismissed` or `dismissal_rate` | Add them |
| `pages/TaskDetailPage.tsx` | `StatusSelect` has no option for `dismissed`, and the status badge falls back to "Pendiente" | Add the status |
| `routes/tasks/index.tsx` | `statusLabels` has no `dismissed`. `nextPendingTask` and `allComplete` test only for `completed`, so any other settled task can appear as the next one and its hour never reads as finished | Use one "is settled" helper (see `isDone` in `main:frontend/src/lib/tasks.ts`) |
| `components/tasks/TaskTimeline.tsx` | The "finished" check covers completed, failed and skipped only | Same helper |
| `components/tasks/DayProgress.tsx` | Dismissed tasks count in `total` but are not shown, so the numbers do not add up | Show "n descartadas" |
| `hooks/useWeeklyStats.ts`, `pages/WeeklyStatsPage.tsx` | Same: the breakdown would not add up | Add dismissed |

`docs/redesign.md` has no glossary term for `dismissed`. The Apple client says
"Descartar por hoy" and "Descartada". Pick a term and add it. Keep it distinct
from "Abandonar misión", which the glossary uses for deleting.

---

## 4. Features to port

Grouped by the remaining phases in `docs/redesign.md`. "Here" means
`feat/redesign`. Paths under "Reference" are in `main:frontend/src/`.

### 4.1 Today (`/tasks`, phase 3, already restyled)

| Feature | Here today |
| --- | --- |
| Undo a completion | Missing. The check is disabled once a task is settled |
| Skip, fail or start from the list | Missing. Only through the detail form |
| Dismiss for today, with undo | Missing |
| Correct a counter (subtract) from the list | Missing. Only +1 |
| Required tasks pinned on top | Missing. They only carry a chip |
| Finished tasks folded away | Missing |

Rules:

- **Toggle.** A tap completes the task, a second tap returns it to `pending`. On
  a counter task, completing jumps the count to the target.
- **Counter.** Reaching the target completes the task. Dropping below it from
  `completed` gives `in_progress`, or `pending` at zero. See `statusForCount`.
- **Dismiss.** Sends `status: dismissed`, then a toast with "Deshacer" that
  restores the previous status.
- **Required tasks ("Sí o sí").** Required tasks that are not settled sit in
  their own stack above the list and are not repeated below. A settled one
  leaves the stack. The ring also shows "Imprescindibles x/y".
- **Finished group.** Completed, skipped, failed and dismissed tasks go in one
  collapsed group.
- **Fast taps.** Updates to one task run one after another, apply at once in
  every cached list and in the detail, and roll back on error. Here, optimistic
  updates cover only the today list.
- **Every action also has a button or menu path.** The Apple client uses
  swipes, but nothing depends on them. The per-task menu has: Iniciar,
  Completar / Marcar pendiente, Omitir, Marcar fallida, Descartar por hoy, Añadir
  nota, Ver y editar, Enviar recordatorio.

The Apple client groups tasks as Mañana (before 12:00), Tarde (before 19:00),
Noche and Cualquier hora. Keep this branch's hour list and timeline unless the
owner asks for the change.

Reference: `features/today/`, `features/task/TaskRow.tsx`,
`features/task/useTaskActions.ts`, `features/task/CounterControl.tsx`,
`queries/tasks.ts`, `lib/tasks.ts`.

### 4.2 Task flows (phase 4: `/tasks/$id`, `/tasks/new`)

**Task detail**

| Feature | Here today |
| --- | --- |
| Quick status and counter controls outside the form | Missing. All changes go through one long form |
| Notes that save on blur and can be cleared | Saved with the form |
| "Solo hoy / Toda la rutina" choice | Exists as a switch with a confirm step. Now "solo hoy" really works for time, priority and the rest |
| Edit category | Missing |
| Delete or dismiss a task | Missing |
| Message on a reminder | Exists on the shared view, missing in the detail |
| Actual start and completion times | Missing |

Rules:

- Delete only one-off tasks, with a confirm step. For routine tasks, offer
  dismiss. Detect one-off tasks with `frequencyConfig.singleInstance`, not with
  `frequency === "custom"` as `main` does (see 4.4).
- The server allows one ping per task every 5 minutes and answers 409
  `ping_rate_limited`. The message limit is set by the client: 280 characters on
  `main`, 200 in the shared view here.
- Show the ping button only when there is someone else to remind and the grant
  has `can_ping`. The detail page here always shows it.
- `hydrateTask` in `queries/tasks.ts` defaults `canEdit` and
  `canApplyToSchedule` to `true` when they are missing. Prefer `false`.

**Create**

| Feature | Here today |
| --- | --- |
| One-off task for any day from the main create form | Only in the agenda dialog, with title and a mandatory time |
| "Any time" option | Missing for routines: range, duration or counter must be picked |
| Counter combined with a time | Missing: `scheduleType` makes them exclusive |
| Create for a shared owner | Missing |
| Interval for weekly and similar repeats | Exists as "Personalizado" |

Rules:

- One-off: `POST /tasks` with `repeating: false`, `frequency: "custom"`,
  `frequencyConfig: { singleInstance: true }`. Dates and times are wall-clock
  values written as UTC (`2026-12-21T09:00:00Z`). The agenda dialog here already
  does this.
- Routine: `POST /schedules`.
- Time (any time / hour / duration) and goal (none / count / water) are separate
  choices in the Apple client.
- "Para" lists only owners who gave create access. It appears only when there is
  at least one.
- The form starts on the day and owner currently in view.

**Water.** Both clients store `waterUnit` and `waterReminder` in
`frequency_config`, but the values differ: `"L"` on `main`, `"vasos"` or
`"litros"` here. Existing data can hold any of them, so read all three. This
branch guesses water tasks from words in the title. The feed now carries
`frequency_config`, so test for those keys instead. The server sends water
reminders when `waterReminder` is `true`.

Reference: `features/task/TaskSheet.tsx`, `features/task/TaskEditForm.tsx`,
`features/create/`.

### 4.3 Agenda and notes (phase 5: `/agenda`, `/notes`)

| Feature | Here today |
| --- | --- |
| Complete, skip, dismiss or count from any day | Missing. Agenda cards only link to the detail |
| Calendar of a shared owner | Missing |
| Week strip next to the month grid | Missing. Month, then day view |
| Completion marks per day | Exists, as counts |
| Undo a note deletion | Missing. Uses `window.confirm` |
| Quick note from any screen | Exists |
| Notes history by day | Exists |

Rules:

- Deleting a note hides it at once and shows a 5 second "Deshacer" toast. The
  `DELETE` call is sent only when the toast closes.
- Notes can be **added only to today**. `POST /notes` takes no date. Hide the
  add button on other days.
- Opening a future day creates that day's tasks on the server. Do not prefetch
  days in bulk.

Reference: `features/calendar/`, `features/notes/`, `queries/notes.ts`.

### 4.4 Routines (phase 6: `/schedules`)

| Feature | Here today |
| --- | --- |
| Edit a routine | Missing. Only pause, resume and cancel |
| Routine detail | Missing |
| History and streaks per routine | Missing |
| Manage a shared owner's routines | Missing |
| Hide one-off tasks from the list | Missing. The list shows them as routines |

Rules:

- Hide only schedules whose `frequencyConfig.singleInstance` is `true`. **Do not
  copy `isOneOffSchedule` from `main`**: it also hides `frequency: "custom"`,
  and `TaskNewPage` here writes that value for biweekly, bimonthly, yearly and
  custom repeats. Those are real routines.
- History covers the last 30 days: current streak, best streak, percentage, and
  one mark per occurrence. Say "veces", not "días".
- Cancelling is permanent in the UI but keeps past data
  (`docs/schedule-delete-policy.md`). Confirm it.
- Without edit access, show the routine as read-only and say why.

Reference: `features/routines/`, `lib/schedules.ts`, `lib/repeat.ts`,
`queries/schedules.ts`, `queries/history.ts`.

### 4.5 Stats (phase 6: `/stats`)

| Feature | Here today |
| --- | --- |
| Ranges: 7 días, 30 días, 3 meses | 7 days only |
| Chart per day, heatmap for 3 months | Bars in a list |
| Dismissed shown separately | Missing |
| Advice when many tasks are dismissed | Missing |
| Stats of a shared owner | Missing |
| Table view of the chart | Missing |

Rules:

- The advice appears with at least 3 dismissed tasks **and** a `dismissal_rate`
  of 20 or more.
- The 3 month range starts on a Monday, 12 weeks before the current week.
- Keep the table view. It is the accessible form of the chart.

Reference: `features/progress/`.

### 4.6 Sharing, activity and profile (phase 6)

| Feature | Here today |
| --- | --- |
| Change someone's access level | Missing. Revoke and share again |
| Undo a revoke | Missing. It is immediate |
| Act on an ally's tasks from the list | Missing. `/shared/$userId` has detail link and ping |
| Ally's calendar, routines and stats | Missing |
| One activity list (pings and invitations) | Two separate lists in Profile |
| Unread badge in the navigation | Missing |
| Server errors next to the profile fields | Missing. Toast only |

Rules:

- The Apple client has an **owner switcher**: a chosen owner applies to Hoy,
  Calendario, Rutinas and Progreso, is not persisted, and resets on logout.
  `/shared/$userId` can stay as the entry point here, but the query keys must
  include the owner.
- Show actions according to the grant flags (`can_view`, `can_create`,
  `can_edit_tasks`, `can_ping`), not the level name.
- Activity sorts newest first, marks an item as read when opened, and refreshes
  every 60 seconds. A ping opens the user's own task. An invitation opens the
  owner's tasks.
- Revoke works like note deletion: 5 seconds to undo, then the call is sent.

Reference: `queries/owner.ts`, `stores/owner.ts`, `queries/sharing.ts`,
`queries/activity.ts`, `features/profile/`, `features/activity/`.

### 4.7 Push notifications and PWA (no phase covers this)

| Feature | Here today |
| --- | --- |
| "Completar" button on a reminder | Broken: the server sends the action, but `notif_sw.ts` ignores it and opens the task |
| Open screens refresh after a push | Missing |
| Guidance for iPhone (must be on the Home Screen) | Missing |

Rules:

- In the service worker, `complete` sends
  `PUT /api/v1/tasks/:id` with `{ "status_level": "completed" }`, refreshing the
  session on a 401. If it fails, open `/tasks/:id`.
- The worker posts `push-received` and `task-completed` to open windows. They
  refresh activity and tasks.
- Never cache `/api` in the worker.
- Push messages link to `/tasks` and `/tasks/:id`. Keep both routes working.

Reference: `sw/service-worker.ts`, `lib/push.ts`, `main.tsx`,
`features/profile/NotificationSection.tsx`.

### 4.8 Across the app

- **Time zone.** The server works in `America/Mexico_City`. `main` computes
  "today" in that zone. `lib/date.ts` here uses the device's zone, so "today" can
  be the wrong day while travelling. See `lib/date.ts` on `main`.
- **API errors.** `main` keeps the server's `code` and field errors in an
  `ApiError`. Here, most calls keep only the message, so field errors and codes
  such as `active_grant_exists` cannot be handled. See `api/client.ts`.
- **Shortcuts.** `⌘/Ctrl+K` opens create, `⌘/Ctrl+1` to `5` open the main
  screens.
- **Freshness.** Today's list is cached for 15 minutes here. That is long for
  data that pushes and allies can change.

---

## 5. What not to port

These belong to the Apple look or conflict with decisions in
`docs/redesign.md`:

- Spring and gesture code (`lib/gesture.ts`, `lib/motion.ts`), the `motion` and
  `vaul` packages, translucent materials, system font, indigo accent. This
  branch allows CSS motion only.
- Swipe rows, pull to refresh and drag-to-dismiss sheets. Port the actions, with
  buttons and menus.
- The Apple navigation, Spanish labels (Hoy, Rutinas, Progreso) and route names
  (`/calendar`, `/routines`, `/progress`, `/activity`). Keep this branch's routes
  and glossary.
- The app icon from `4622e3d`, unless the owner wants the same mark here.

---

## 6. Code worth reusing

Pure logic with no UI, most of it with tests next to it on `main`:

| File on `main` | Use |
| --- | --- |
| `frontend/src/lib/tasks.ts` | Settled check, sorting, day summary, `statusForCount` |
| `frontend/src/lib/date.ts` | Dates in the server's time zone |
| `frontend/src/lib/schedules.ts`, `lib/repeat.ts` | Water check, repeat text, form values (not `isOneOffSchedule`, see 4.4) |
| `frontend/src/features/create/createForm.ts` | Validation and payloads for one-off tasks and routines |
| `frontend/src/features/progress/ranges.ts` | Ranges, dismissal advice, heatmap steps |

They use `main`'s camelCase types (`isRequired`, `startTime`). This branch's feed
items use the server's names (`is_required`, `schedule_start_time`), so adapt
the types when copying.

`pages/RoutineConfigurationPage.tsx` and `components/tasks/createTask.tsx` have
no importers on this branch. Phases 4 and 6 of the plan list them for
restyling. Check, then delete them instead.

---

## 7. Known limits

Still open on the server (`main:docs/backend-gaps.md`):

- Notes cannot be created for a past day.
- There is no admin screen, because `GET /users` does not exist.

Server behavior to design around:

- Viewing a day creates its tasks.
- A pending task whose end time has passed becomes `skipped` on its own, so
  "Omitida" does not always mean that the user chose it.
- **`in_progress` does not last.** Loading today or a day recalculates every
  unsettled task, so a started task is saved back as `pending` or `skipped`. The
  code did this before these changes too. Fix it on the server before giving
  "Iniciar" a visible place in the UI (`CreateUsersTodayTasks` and
  `CreateUserTasksForDate` in `internal/db/tasks.go`).
- `POST /schedules` with `repeating: false` still generates a task every day. Use
  `POST /tasks` for one-off tasks.

---

## 8. Suggested order

1. Agree the scope with the owner and update `docs/redesign.md`.
2. Cherry-pick the backend, run the migrations and the integration tests.
3. Apply the fixes in section 3. Nothing else depends on new design work.
4. Extend the shared data layer: `dismissed`, owner in calls and query keys,
   routine update and history, grant update, error codes.
5. Add each feature while its screen is restyled in phases 4 to 6, then return
   to Today for section 4.1.
6. Fix the push "Completar" action. It is small and independent of the design.
