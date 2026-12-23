# Frontend Redesign Plan

Branch: `feat/redesign`
Started: 2026-10-30
Status: Phases 1–8 complete; pull request not opened yet

This document is the source of truth for the redesign. It records the design
decisions, the reasons behind them, and the order of work. Update the progress
checklist and the decision log as work moves forward, so anyone can resume
from here.

**Creative direction:** a "player system console", inspired by the System
windows in *Solo Leveling*: the app speaks to the user like a game system that
issues daily quests, tracks progress and reports status. Inspiration only: no
logos, character art, names or other assets from the series.

Design direction was produced with the `ui-ux-pro-max` skill (design-system
search for "gamified quest tracker HUD sci-fi dark", plus style, typography and
color searches). Where this plan departs from the skill output, the decision
log says why. An earlier "soft minimalism / amber" direction was dropped on
2026-10-30 after the console brief; see the decision log.

---

## 1. Current state (audit)

What exists today, observed on `main` at `feed7f8`:

- **Aesthetic:** "cosmic" Material Design 3 look. Deep violet/navy surfaces,
  neon violet and cyan accents, glow shadows
  (`shadow-[0_0_20px_rgba(175,162,255,0.15)]`), gradients on buttons and
  progress bars, uppercase wide-tracked headings. Already close in mood to a
  console, but the glow is applied everywhere, so nothing stands out, and the
  structure (rounded MD3 cards) does not read as "system windows".
- **Two parallel token systems** in `frontend/src/styles.css`:
  - shadcn semantic tokens (`--background`, `--primary`, ...) in OKLCH.
  - ~55 MD3 tokens (`--t-surface-container-high`, `--t-on-tertiary-fixed`, ...)
    exposed as Tailwind colors and used in ~30 component files.
  - `@theme inline` maps `--color-primary` to the MD3 value, so the shadcn
    `--primary` value is dead. `--color-background` is declared twice.
- **Hardcoded colors** inside arbitrary shadows (`rgba(112,0,255,0.15)` etc.)
  that do not follow the theme.
- **Icons:** Material Symbols web font (`MaterialIcon`, ~189 uses in 29 files)
  loaded with `display=block`, so icons are invisible until the font arrives.
  `lucide-react` is also installed and used in 11 files. Two icon systems.
- **Fonts:** Manrope from Google Fonts for everything. `Space Grotesk` is
  self-hosted but unused. `Roboto Mono` self-hosted, used in 2 places.
- **Navigation:** no persistent navigation. All primary destinations (Hoy,
  Agenda, Notas, Rutinas, Estadísticas) live inside the floating action button
  menu (`components/layout/FloatingActionButton.tsx`), mixed with create
  actions. Profile is the top-left avatar. Destinations are hidden until the
  user opens the menu, and the current location is never indicated.
- **Layout shell:** `components/layout/AppShell.tsx` wraps every authenticated
  route except task detail. One place to change global layout.
- **Language:** UI copy is Spanish, with some English leftovers
  ("Timeline", "Today's Progress", "% Done").
- **Product name:** inconsistent. "Routine Ritual" in `index.html` title,
  `TopAppBar` default, `LoginForm`, `RegisterPage`,
  `RoutineConfigurationPage`, `notifications/notif_sw.ts` fallback and the
  backend push title (`internal/routes/notifications.go:131`). "Cosmica Task
  Tracker" in the meta description, PWA manifest (`vite.config.ts`) and
  `README.md`.

### Screen inventory

| Route | Page / component | Purpose |
| --- | --- | --- |
| `/login`, `/register` | `LoginForm`, `pages/RegisterPage.tsx` | Auth |
| `/tasks` | `routes/tasks/index.tsx` | Today: task list + day progress |
| `/tasks/new` | `pages/TaskNewPage.tsx` | Create routine/task |
| `/tasks/$id` | `pages/TaskDetailPage.tsx` | Task detail and actions |
| `/agenda` | `routes/agenda.tsx` | Day/calendar agenda |
| `/notes`, `/notes/history`, `/notes/$id`, `/notes/$id/edit` | `routes/notes/*` | Daily notes |
| `/schedules` | `routes/schedules.tsx`, `pages/RoutineConfigurationPage.tsx` | Routine configuration |
| `/stats` | `pages/WeeklyStatsPage.tsx` | Weekly statistics |
| `/dashboard` | `pages/TimelineDashboard.tsx` | Timeline of today |
| `/profile` | `pages/ProfilePage.tsx` | Profile, sharing, notifications |
| `/shared/$userId` | `routes/shared/$userId.tsx` | View a shared user's routines |

---

## 2. Goals

1. **Feel like a player console.** Every screen is a "system window":
   precise, glowing blue lines, bracketed titles, quest-style progress, and a
   System that talks to the user as a player. The user should feel they are
   clearing daily quests.
2. **Light mode first.** Most users use light mode and new users start in
   it. The console look must work fully in light; dark is the secondary
   theme, not the reference.
3. **Glow means something.** Glow and bright color mark what matters now
   (active quest, primary action, alerts). Everything else is calm.
4. **One token system.** Only shadcn semantic tokens plus a small set of app
   tokens. No raw hex or `rgba()` in components.
5. **Visible navigation.** Primary destinations always visible, current
   location always indicated.
6. **One icon system.** `lucide-react` only.
7. **Accessible despite the effects.** The HUD style is rated high-risk for
   accessibility by the skill. WCAG AA contrast in both themes, glow never
   carries readability, visible focus, 44×44 px touch targets, and
   `prefers-reduced-motion` turns off all decorative motion.
8. **Same functionality as `main`.** The client on `main` gained features
   while this branch was in progress. All of them are in scope here, with this
   branch's look, routes and glossary. `docs/redesign-handoff.md` lists them.
   (Until 2026-12-21 this goal read "No behavior changes".)

Non-goals: features that `main` does not have (no XP, levels or rewards
logic; the character page shows example values only), backend changes beyond the ones from `main` and the `in_progress` fix,
changing route paths, adding an animation library, using assets from the
series.

---

## 3. Design decisions

### 3.1 Style: System console (HUD / FUI)

Skill style match: **HUD / Sci-Fi FUI** (thin 1 px lines, neon blue on near
black, technical markers, decorative brackets, transparency, glow). Tuned to
the *Solo Leveling* System look and to daily use:

- **System window** is the core surface. Light: near-white panel with a
  faint blue tint, 1 px system-blue border, soft blue halo, blue corner
  brackets, and a pale-blue title band. Dark: translucent navy panel with the
  same frame and a stronger glow. Both have an uppercase bracketed title,
  e.g. `[ MISIÓN DIARIA ]`, optionally preceded by a small "!" alert badge.
- **Sharp geometry.** Radius 2–4 px on windows and buttons (not rounded
  cards). Chips may use a clipped corner. Thin divider lines inside windows.
- **Background:** light: pale blue-white with a faint static blue grid.
  Dark: near-black navy with the same grid and a radial vignette. No moving
  background.
- **Glow budget:** at most one glowing element group per viewport region:
  the window frame, the primary action, the active quest, or an alert. Body
  text never glows.
- **No gradients on controls** except the progress fill, which may use a
  short blue-to-cyan "energy" gradient.
- **Alert windows** (failed/penalty, destructive confirmations) use the same
  frame in red.
- **No scanline overlay.** Dropped in phase 1: it adds noise behind text,
  most of all in the light theme, and the grid already gives the HUD
  texture.

### 3.2 Color

Skill color base: HUD style (`#0B0B10` background, `#3B82F6` accent) and the
"Arcade" profile's dark navy. Shifted to the azure/cyan of the System windows
and extended with semantic states. All values checked for contrast (table
below).

Light theme (default, primary experience):

| Token | Value | Use |
| --- | --- | --- |
| `--background` | `#F2F7FD` | App background (under the grid) |
| `--foreground` | `#0A1A30` | Body text |
| `--card` | `#FFFFFF` | System window fill (rendered at ~92% over the grid) |
| `--card-foreground` | `#0A1A30` | |
| `--popover` / `-foreground` | `#FFFFFF` / `#0A1A30` | Menus, dialogs |
| `--primary` | `#0B6BCB` | System blue: primary buttons, active nav, progress, window frames, corner brackets |
| `--primary-foreground` | `#FFFFFF` | Text/icons on primary |
| `--primary-text` | `#0B5CAD` | System blue as text/icons and window titles |
| `--secondary` | `#E3EEFA` | Window title band, selected chips, hovered rows |
| `--secondary-foreground` | `#0A1A30` | |
| `--muted` / `--accent` | `#EAF1F9` / `#DCE8F6` | Muted fills, skeletons / shadcn hover fills |
| `--muted-foreground` | `#44607F` | Secondary text, labels |
| `--success` | `#0F7B6C` | Quest cleared |
| `--success-foreground` | `#FFFFFF` | |
| `--warning` | `#8A5A00` | Late / time warnings |
| `--warning-foreground` | `#FFFFFF` | |
| `--destructive` | `#C8102E` | Failed quest, penalty, delete |
| `--destructive-foreground` | `#FFFFFF` | |
| `--border` | `#CFDDEE` | Decorative dividers |
| `--input` | `#5B7A9C` | Form control borders (needs 3:1) |
| `--ring` | `#0B6BCB` | Focus ring |
| `--glow` | `#2F8FE8` | Halo color; used at low alpha (15–30%) on frames only, never on text |

Dark theme (secondary):

| Token | Value | Use |
| --- | --- | --- |
| `--background` | `#050A14` | App background |
| `--foreground` | `#E6F1FF` | Body text |
| `--card` | `#0B1628` | System window fill (solid equivalent; rendered at ~90% opacity over the background) |
| `--card-foreground` | `#E6F1FF` | |
| `--popover` / `-foreground` | `#102038` / `#E6F1FF` | Menus, dialogs, raised windows |
| `--primary` | `#38B6FF` | System blue: primary buttons, active nav, progress, window frames |
| `--primary-foreground` | `#050A14` | Text/icons on primary |
| `--primary-text` | `#6CCBFF` | System blue used as text/icons and window titles |
| `--secondary` | `#102038` | Raised fills: selected chips, hovered rows |
| `--secondary-foreground` | `#E6F1FF` | |
| `--muted` / `--accent` | `#0F1D33` / `#16294A` | Muted fills, skeletons / shadcn hover fills |
| `--muted-foreground` | `#8FA8C8` | Secondary text, labels |
| `--success` | `#2EE6C5` | Quest cleared |
| `--success-foreground` | `#050A14` | |
| `--warning` | `#FFC857` | Late / time warnings |
| `--warning-foreground` | `#050A14` | |
| `--destructive` | `#FF5468` | Failed quest, penalty, delete |
| `--destructive-foreground` | `#050A14` | |
| `--border` | `#1E3A5F` | Decorative dividers, inactive frames |
| `--input` | `#4A7FB8` | Form control borders (needs 3:1) |
| `--ring` | `#6CCBFF` | Focus ring |
| `--glow` | `#38B6FF` | Glow color (box-shadow/text-shadow only) |

Measured contrast (WCAG ratio):

| Pair | Light | Dark |
| --- | --- | --- |
| foreground on background | 16.2 | 17.4 |
| muted-foreground on card | 6.5 | 7.4 |
| primary-foreground on primary | 5.3 | 8.8 |
| primary-text on card | 6.7 | 10.0 |
| success on card | 5.2 | 11.4 |
| warning on card | 5.9 | 11.8 |
| destructive on card | 5.9 | 5.8 |
| input border on card | 4.5 | 4.3 |
| ring on card | 5.3 | 10.0 |

Rules:

- Contrast is measured without glow. Glow is decoration.
- State is never shown by color alone: cleared quests get a check icon, a
  `COMPLETADA` label and strikethrough; failed ones get an icon and
  `FALLIDA` / `OMITIDA` label.
- Chart colors (`--chart-1..5`) are redefined from blue/cyan/teal/amber/red
  during the stats phase and validated with the `dataviz` skill.
- Implement tokens in OKLCH in `styles.css` (shadcn convention). Hex values
  above are the design reference.

### 3.3 Typography

Skill pairing **Orbitron + Exo 2** (futuristic display + readable body).

- **Orbitron** (display): window titles, page titles, big numbers (progress
  %, counters, stats), uppercase overline labels. Never for paragraphs or
  form text. Its Google Fonts `latin` subset covers U+0000–00FF, so Spanish
  accents and `¿¡ñ` are available.
- **Exo 2** (body and UI): everything else, weights 400/500/600/700. Numbers
  in lists use `tabular-nums`.
- Self-host both variable fonts in `frontend/public/fonts/` (same as existing
  fonts) to avoid third-party requests and layout shift. Use
  `font-display: swap`.
- Remove Manrope (Google Fonts link), Space Grotesk (unused) and Roboto Mono.
- Scale (rem): 0.75 overline (Orbitron, uppercase, `tracking-[0.2em]`),
  0.875 small, 1 body (16 px minimum for body), 1.125 lead, 1.25 window title,
  1.5 page title, 2.25–3 big numbers. Line height 1.5 body, 1.2 display.
- Tailwind tokens: `--font-display` (Orbitron) and `--font-sans` (Exo 2).
  `--font-headline/body/label` are legacy aliases to Exo 2, removed in
  phase 7.
- Orbitron has proportional digits and no `tnum` feature (checked in the
  font file). Numbers that change while visible (counters, live progress %)
  use Exo 2 with `tabular-nums` at display weight, so they do not jitter.
  Orbitron is for titles and static numbers.

### 3.4 Icons

- **lucide-react only.** Replace `MaterialIcon` usages, then delete
  `components/ui/MaterialIcon.tsx`, the `.material-symbols-outlined` CSS and
  the Material Symbols font link.
- Thin stroke to match 1 px lines: stroke width 1.75, set once globally with
  a `.lucide` rule in `styles.css` (no per-icon prop). Sizes: 16 px inline,
  20 px in buttons and nav, 24 px in window title badges and empty states.
- Decorative icons get `aria-hidden`; icon-only buttons keep their Spanish
  `aria-label`.
- Mapping table in section 6.

### 3.5 Spacing, radius, elevation, effects

- Spacing: Tailwind default 4 px scale. Page gutter 16 px mobile, 24 px md+.
  Content max width `max-w-3xl` for lists/forms, `max-w-5xl` for agenda and
  stats.
- Radius: `--radius: 0.25rem`. Windows and buttons `rounded-sm`/`rounded`,
  progress bars square ends or `rounded-sm`.
- Effects defined once in `styles.css` and used via utilities, never inline:
  - `--shadow-glow-sm`: `0 0 0 1px` glow at 40% + `0 0 12px` glow at 25%.
  - `--shadow-glow-md`: same, `0 0 24px` at 35% (active quest, open dialog).
  - Light values are softer: halo at 15% (`sm`) / 25% (`md`) of `--glow`.
  - `.text-glow`: `0 0 8px` glow at 60%, for display titles only, **dark
    theme only** (text-shadow on light backgrounds blurs text).
  - `.bg-hud-grid`: static 1 px grid at ~4% opacity (light: `--primary` at
    ~6%) + radial vignette in dark.
  - `.hud-corners`: corner brackets via pseudo-elements on system windows.
- Elevation comes from border strength and halo, not drop shadows, in both
  themes.
- Design and review every screen in light first, then check dark.

### 3.6 Motion

CSS only (no GSAP; not a dependency). Skill motion dial: standard, but kept
functional.

- **Window open:** 220 ms; frame scales from `scaleY(0.85)` with opacity
  0→1, `ease-out`. Used for dialogs, sheets, toasts and page-level windows on
  route change. Exit 150 ms.
- **Quest cleared:** check button fills, row border flashes success glow once
  (300 ms), then settles. Toast appears as a system message.
- **List stagger:** up to 40 ms per row, max 6 rows, then no delay.
- **Hover/press:** 150 ms color/glow transitions; `active:scale-[0.98]` on
  buttons only. No hover lift on rows.
- Animate `opacity` and `transform` only (glow changes via `box-shadow`
  transitions are allowed on hover; keep them short).
- No blinking, flicker, glitch or scanning loops on text.
- `@media (prefers-reduced-motion: reduce)`: disable all of the above,
  render final state.

### 3.7 Navigation and information architecture

Primary destinations (6). Nav labels use the
game voice (section 3.9). Each window shows a one-line subtitle in plain
Spanish so the meaning stays clear (e.g. `[ HABILIDADES ]` → "Tus rutinas
semanales").

| Label | Route | Was | Icon (lucide) |
| --- | --- | --- | --- |
| Misiones | `/tasks` | Hoy | `Swords` |
| Itinerario | `/agenda` | Agenda | `CalendarDays` |
| Bitácora | `/notes` | Notas | `NotebookPen` |
| Habilidades | `/schedules` | Rutinas | `Repeat` |
| Mercado | `/market` | (new) | `ShoppingCart` |
| Estado | `/stats` | Estadísticas | `ChartColumn` |
| Personaje | `/character` | (new) | `PersonStanding` |

- **Mobile (< md):** the floating menu (`components/layout/FloatingMenu.tsx`),
  adapted from the Apple redesign. A 56 px button at the bottom right opens
  label + icon items over a dimmed screen: the 6 destinations on top, a
  divider, then the create actions next to the thumb. The current screen has
  an accent border and `aria-current="page"`. The backdrop, the button,
  Escape or any item closes it. It is a Radix `DropdownMenu`, which gives
  arrow keys, focus return and scrolling on low screens.
- **Desktop (md+):** left sidebar as a tall system window with the same 6
  items, app name in Orbitron at top, profile and theme toggle at the bottom.
  Plain `<aside>` (`components/layout/SideNav.tsx`), not shadcn
  `components/ui/sidebar.tsx`: no collapse, cookie state or shortcut is
  needed, and mobile uses the floating menu instead of a sheet.
- **Top bar:** page title in Orbitron, back button when `showBackButton`,
  profile and theme toggle on mobile only.
- **Create actions:** "Nueva misión" (`/tasks/new`; "Habilidad para …" when
  the chosen ally allows it) and "Nueva entrada" (quick note dialog, which
  opens `/notes` after saving if the current screen does not list the note).
  On desktop the floating menu holds only these two.
- **Timeline becomes a toggle inside Misiones.** `/tasks` gets a segmented
  control in the `[ MISIÓN DIARIA ]` title bar: "Lista" / "Línea de tiempo".
  The view lives in a search param, `/tasks?vista=lista|linea` (default
  `lista`), validated with `validateSearch`, so it is deep-linkable and the
  back button works. The control is a `role="tablist"` (shadcn `Tabs`) with
  keyboard arrows. `TimelineDashboard` renders inside the window when
  `vista=linea`, without its own page header; both views share
  `getTodayTasksOpts`.
- `/dashboard/` redirects to `/tasks?vista=linea` so old links and bookmarks
  keep working; `/dashboard/stats` keeps redirecting to `/stats`. Internal
  links to `/dashboard` (`pages/RoutineConfigurationPage.tsx` lines ~98 and
  ~114) change to `/tasks`.
- All changes live in `AppShell` and `components/layout/*`. Route files do not
  change except for removed props.

### 3.8 Components

New presentational components in `frontend/src/components/system/`:

- **`SystemWindow`**: frame + title bar + body. Props: `title`, `variant`
  (`default` | `alert` | `success`), `badge` (show "!"), `glow`
  (`none` | `sm` | `md`), `as` (section/article/dialog content). Renders
  `<section aria-labelledby>` with the title as heading. Corner brackets
  are decorative (`aria-hidden`).
- **`QuestProgress`**: label, `[3/5]` counter in Orbitron with
  `tabular-nums`, and a bar (`--muted` track, primary→cyan fill). Wraps a
  native `<progress>` or `role="progressbar"` with `aria-valuenow`.
- **System messages** (no wrapper component): the shared `Toaster`
  (`components/ui/sonner.tsx`) is styled as a system window and adds the
  `[ AVISO ]` / `[ ALERTA ]` line from the toast type with CSS, so every
  existing `toast.*()` call gets the look without changes. Placed
  bottom-left, beside the floating menu button on phones and after the
  sidebar from `md` up, so it never covers either.
  Error/warning toasts tint frame, glow and icon.

Restyled existing components:

- **Task row (`TaskCard`)** = quest line inside the daily-quest window: time
  in `tabular-nums`, title, `OBLIGATORIA` chip for required tasks, and a
  44×44 check button (outline frame when pending, filled success with check
  when cleared). The title area becomes the detail link (bigger target)
  instead of a separate eye button.
- **Counter tasks (`CounterTaskProgress`)** = quest objectives in the
  `Flexiones [40/100]` style, using `QuestProgress`.
- **States:** cleared = muted text, strikethrough, success check,
  `COMPLETADA`; failed/skipped = alert frame, icon, `FALLIDA`/`OMITIDA`;
  active (timeline) = `glow-md` frame.
- **Day progress (`DayProgress`)** = header of the daily-quest window:
  big Orbitron percent, `QuestProgress`, and a line like
  "Completa todas las misiones obligatorias." (presentation only).
- **Stats (`WeeklyStatsPage`)** = `[ ESTADO ]` window: stat blocks with
  uppercase Orbitron labels and big numbers, two-column on md+.
- **Dialogs/sheets/popovers** use the `SystemWindow` frame and the open
  animation. Destructive confirmations use `variant="alert"`.
- **Forms:** shadcn `Form` + `Input` with 1 px `--input` borders, glow on
  focus in addition to the ring, visible labels, helper text, errors under the
  field with `aria-describedby`.
- **Empty, loading, error states:** each list has all three, inside a system
  window. Empty: "No hay misiones para hoy, Jugador." Loading: `Skeleton` rows with
  reserved height. Error: alert window with retry.

### 3.9 Voice and copy

**Full game voice.** The app is "el Sistema"; the user is "Jugador". All
UI copy (titles, nav, buttons, labels, empty/error states, toasts) speaks in
that voice. User data (task titles, notes) is never changed. All copy in
Spanish. Fix English leftovers ("Timeline", "Today's Progress", "% Done").

Rules:

- Window titles: uppercase, bracketed: `[ ESTADO ]`.
- System messages: `[ AVISO ]`, `[ ALERTA ]` or `[ ERROR ]` line, then a
  short sentence addressed to the player.
- Each window has a plain one-line subtitle, so game terms never hide what
  a screen does.
- Buttons keep a clear verb: game flavor is fine ("Aceptar misión"), but the
  action must stay obvious. `aria-label`s use the same words as visible text.
- Backend messages shown in toasts stay as returned by the API, under an
  `[ AVISO ]` title.

Glossary (use these words everywhere, one term per concept):

| Concept | Game term |
| --- | --- |
| Product name | Cosmica Tasktracker |
| App (in copy) | el Sistema |
| User | Jugador |
| Task | Misión |
| Today's tasks | Misión diaria |
| Counter task target | Objetivo (`Flexiones [40/100]`) |
| Required task | Misión obligatoria |
| Routine / schedule | Habilidad |
| Note | Entrada de bitácora |
| Notes | Bitácora |
| Agenda | Itinerario |
| Purchases and prices | Mercado |
| Purchase, or prices seen without buying | Ticket |
| Stats | Estado |
| 3D character and its sheet | Personaje |
| Character skill (not a routine) | Talento |
| Notifications | Mensajes del sistema |
| Sharing / shared user | Aliados / Aliado |
| Register | Despertar |
| Login | Acceso al sistema |
| Logout | Desconectar |
| Task dismissed for the day (`dismissed`) | Descartar por hoy / Descartada |

Copy table (extend per screen during implementation):

| Place | Copy |
| --- | --- |
| Today window | `[ MISIÓN DIARIA ]` · "Misiones de hoy" |
| Day progress | "Progreso de la misión diaria" + `[3/5]` |
| Day 100% | toast `[ AVISO ] Misión diaria completada. Buen trabajo, Jugador.` |
| Required chip | `OBLIGATORIA` |
| Required failed | `[ ALERTA ] Misión obligatoria fallida.` + `PENALIZACIÓN` chip |
| Complete button | aria-label "Completar misión" |
| Cleared | `COMPLETADA`; toast `[ AVISO ] Misión completada.` |
| Failed / skipped | `FALLIDA` / `OMITIDA` |
| Dismissed | button "Descartar por hoy", label `DESCARTADA`; toast `[ AVISO ] Misión descartada por hoy.` + "Deshacer" |
| New task FAB / page | "Nueva misión" · `[ NUEVA MISIÓN ]` · submit "Aceptar misión" |
| Task detail | `[ INFORMACIÓN DE LA MISIÓN ]` |
| Delete task | "Abandonar misión" (alert window confirm) |
| Agenda | `[ ITINERARIO ]` · "Tus misiones por día" |
| Notes | `[ BITÁCORA ]` · "Tus notas del día"; new note "Nueva entrada" |
| Notes history | `[ ARCHIVO DE BITÁCORA ]` |
| Routines | `[ HABILIDADES ]` · "Tus rutinas semanales" |
| Stats | `[ ESTADO ]` · "Tu rendimiento de la semana" |
| Character | `[ PERSONAJE ]` · "Tus atributos y talentos · valores de ejemplo" |
| Profile | `[ JUGADOR ]` · "Perfil y ajustes" |
| Notifications | `[ MENSAJES DEL SISTEMA ]` |
| Sharing settings | `[ ALIADOS ]` · "Comparte tus misiones" |
| Backup | `[ RESPALDO ]` · "Guarda o recupera tus rutinas, notas e historial" |
| Delete account | `[ ELIMINAR CUENTA ]` · alert window, confirmed with the password |
| Public pages | "Acerca de", "Privacidad" and "Términos" use plain language, not the game voice, because they must be clear to anyone |
| Drive backups | `[ RESPALDOS EN DRIVE ]` · "Respaldar ahora" / "Ver respaldos" / "Reconectar" |
| Shared user view | `[ ALIADO: <nombre> ]` |
| Today view toggle | "Lista" / "Línea de tiempo" |
| Login | `[ ACCESO AL SISTEMA ]` · submit "Entrar" |
| Register | `[ DESPERTAR ]` · "Registro de nuevo jugador" · submit "Despertar" |
| Logout | "Desconectar" |
| Empty today | "No hay misiones para hoy, Jugador." |
| Generic error | `[ ERROR ] El Sistema no respondió.` + "Reintentar" |
| Loading (screen reader) | "Cargando datos del Sistema" |

---

## 4. Token migration strategy

Changing ~55 MD3 color names in one step across ~30 files is risky. Plan:

1. **Phase 1 – re-theme in place.** Rewrite `styles.css`: new semantic tokens
   (section 3.2) in `:root` (light, default) / `.dark`, and point every legacy MD3
   Tailwind color at the closest new token. The app is re-colored immediately
   and nothing breaks.
2. **Phases 3–6 – migrate per screen.** While restyling each screen, replace
   MD3 class names with semantic ones (`bg-card`, `text-muted-foreground`,
   `text-success`, ...), replace arbitrary shadows with the glow utilities,
   and wrap content in `SystemWindow`.
3. **Phase 7 – delete legacy.** When `grep` finds no MD3 class names, remove
   the `--t-*` variables and their `@theme` mappings.

Legacy-to-semantic mapping used in phase 1:

| Legacy class root | New token |
| --- | --- |
| `surface` | `background` |
| `surface-container-lowest`, `surface-container-low`, `surface-container` | `card` |
| `surface-container-high`, `surface-container-highest`, `surface-variant` | `secondary` |
| `on-surface`, `on-background`, `foreground` | `foreground` |
| `on-surface-variant`, `outline` | `muted-foreground` |
| `outline-variant` | `border` |
| `primary`, `primary-dim`, `surface-tint` | `primary` |
| `primary-container` | `secondary` |
| `on-primary` | `primary-foreground` |
| `tertiary` | `success` |
| `error`, `error-dim` | `destructive` |
| `error-container` | `destructive` at 12% |
| `on-error` | `destructive-foreground` |
| `font-headline`, `font-body`, `font-label` | Exo 2 (same as `font-sans`) |

Only names actually used in `.tsx` files got an alias. Legacy `secondary`
(MD3) had no app usages, so `secondary` is the shadcn semantic token.

---

## 5. Implementation phases and progress

Each phase ends with `bun run build` and `bun test` passing in `frontend/`
(run `bun install` first; `node_modules` is not present in a fresh checkout),
a manual check in light (first) and dark at 375 px and 1280 px, and one
commit.

- [x] **Phase 0 – Plan.** This document. Branch `feat/redesign`.
- [x] **Phase 1 – Foundations.** `styles.css` tokens (dark/light, OKLCH),
      legacy MD3 remap, radius, glow/grid/corner utilities, window-open
      keyframes, reduced-motion rule. Self-host Orbitron + Exo 2, remove
      Manrope/Space Grotesk/Roboto Mono. Update `index.html` (font links,
      `theme-color` `#F2F7FD` / `#050A14`, meta description). Default theme
      `light` when no preference is stored: `getStoredPreference()` in
      `hooks/useTheme.ts` and the pre-paint script in `index.html`, plus
      `THEME_COLORS`. Stored preferences (including `system`) are kept.
      Rename product to **Cosmica Tasktracker** everywhere: `index.html`
      title and meta description, `vite.config.ts` manifest `name`
      (`short_name` stays "Cosmica"), `TopAppBar` default title,
      `LoginForm`, `RegisterPage`, `RoutineConfigurationPage`,
      `notifications/notif_sw.ts` fallback title, backend push title in
      `internal/routes/notifications.go`, `README.md` heading.
      Decide on scanlines.
      Done: also renamed `public/manifest.json` (was the TanStack sample).
      Fonts are self-hosted latin-subset variable woff2 files
      (`Orbitron-latin-var.woff2`, `Exo2-latin-var.woff2`), preloaded in
      `index.html`. Material Symbols link stays until phase 7.
- [x] **Phase 2 – System components + shell.** `SystemWindow`,
      `QuestProgress`, `SystemMessage` (sonner theme). Bottom nav (mobile),
      sidebar (desktop), new `TopAppBar`, create-only FAB, `AppShell` with
      `bg-hud-grid`. Migrate `components/layout/*` to lucide.
      Done: also set top-bar titles in every route to the glossary, removed
      the `topBarAlign` prop, deleted unused `components/Header.tsx`.
      Files: `components/system/{SystemWindow,QuestProgress}.tsx`,
      `components/layout/{navigation.ts,BottomNav,SideNav,ThemeToggle,ProfileLink}.tsx`.
      Glow utilities resolve `--glow` on the element, so a window or toast
      re-tints its glow by overriding `--glow` (alert = destructive).
- [x] **Phase 3 – Today.** `/tasks`, `TaskCard`, `DayProgress`,
      `CounterTaskProgress`, `DayNavHeader`, `scheduleList`. Lista /
      Línea de tiempo toggle with `?vista=`, `TimelineDashboard` restyled
      and embedded, `/dashboard/` redirect, `/dashboard` links updated.
      Done: timeline moved to `components/tasks/TaskTimeline.tsx` (takes
      `tasks` as a prop; parent owns loading/error/empty). Toggle sits in
      the window body under the progress (the title bar is too narrow on
      phones for both). `/tasks?vista=linea` is the only accepted value;
      no param = Lista. Hour buckets stack above their cards on phones,
      side column from `sm`. "Ver todas" uses shadcn `Dialog` (focus
      trap, Escape) instead of a custom overlay. `DayProgress` renders
      nothing when there are no tasks (the window shows the empty state)
      and fires the "Misión diaria completada" toast only on the
      transition to 100%, not on load. Deleted dead
      `components/tasks/{taskCard,scheduleList}.tsx` and
      `pages/TimelineDashboard.tsx`.
      Fixed: timeline marked failed/skipped tasks as "en curso"; they now
      show as Fallida/Omitida and never become the active task.
      Unscheduled tasks show "Sin horario" instead of the creation time.
- [x] **Phase 3b – Foundations and Misiones features.** Backend commits from
      `main`, `in_progress` fix, compatibility fixes (handoff section 3),
      shared data layer, Misiones features (handoff section 4.1).
      Done 2026-12-21: started tasks stay in progress on the server; one task
      cache per owner with optimistic, serialized updates and rollback; the
      `dismissed` status everywhere; "today" and "now" in the server's time
      zone; "Obligatorias" and "Finalizadas" groups; one-tap completion, "⋮"
      menu and counter − / +; ally switcher and reminder dialog on Misiones.
      Schedule times on the task detail no longer shift with the browser's
      time zone. Dead files removed: `RoutineConfigurationPage`, `createTask`,
      `services/tasks`, `types/task-config`.
      Left for later phases: pass `ownerSwitcher` on Itinerario, Habilidades
      and Estado, and make `/shared/$userId` select the ally.
- [x] **Phase 4 – Task flows.** `/tasks/new` (`TaskNewPage`),
      `/tasks/$id` (`TaskDetailPage`). Features: handoff section 4.2.
      Done 2026-12-21: one create form for one-day tasks and routines
      (`TaskForm`, rules in `lib/schemas/taskForm.ts`), with time and goal as
      separate choices, "Para" for allies and the day in view as default.
      Detail: one-tap status and counter, notes saved on blur, edit form in
      its own window ("Solo este día" / "Toda la habilidad"), "Abandonar
      misión" for one-day tasks only. The date can be edited only on one-day
      tasks: moving a routine's task would make the server create it again.
      Shared pieces: `SystemDialog`, `ConfirmDialog`, `system/Field.tsx`, and
      `Button` in console style (`size="touch"` for 44 px).
- [x] **Phase 5 – Agenda and notes.** `/agenda`, `DayCalendar`,
      `AgendaCalendar`, `/notes/*`, `NoteCard`, `NoteForm`,
      `QuickNoteDialog`, `NotesCalendar`. Features: handoff section 4.3.
      Done 2026-12-21: the agenda day uses `TaskCard`, so every action works
      on any day and for allies; its create button opens `/tasks/new?date=`
      (the quick task dialog is gone). `WeekStrip` sits above the agenda and
      the notes of a day, with the same marks as the month grid
      (`hooks/useDayMarkers.ts`). Since the date picker change of
      2026-12-21, `/agenda` has no separate month screen: `AgendaDatePicker`
      replaces `AgendaCalendar`, and the month opens inside it
      (`MarkedCalendar`, shared with `DayCalendar`). `DayCalendar` is now only
      used by the notes. Weeks start on Monday. `/notes` and
      `/notes/history?date=` share `NotesDay`. A deleted note is hidden
      through `stores/hiddenItems.ts`, so a refetch cannot bring it back
      during the 5 seconds.
      `SystemError` is the shared error window.
- [x] **Phase 6 – Routines, stats, profile, sharing, auth.** `/schedules`,
      `/stats` (`WeeklyStatsPage`, chart
      tokens), `/profile` (`ProfilePage`, `SharingSettings`,
      `NotificationInbox`), `/shared/$userId`, `/login`, `/register`.
      Features: handoff sections 4.4 to 4.8.
      Done 2026-12-21. Routines: list with filters, detail with history,
      pause, edit and cancel. Stats: 7 days, 30 days or 3 months, columns or
      heatmap (`components/stats/`), and the same data as a table.
      `/shared/$userId` selects the ally and opens `/tasks`; it is the target
      of invitations and of their push messages. Reminders and invitations are
      one list in `/profile`, counted on the profile link. Removals with
      "Deshacer" share `lib/removeWithUndo.ts`: it sends them when the message
      closes, on logout and when the page closes. The service worker completes
      tasks from a notification and tells the open windows to refresh
      (`notifications/workerMessages.ts`). Shortcuts are in
      `hooks/useShortcuts.ts`. The profile numbers now come from the server
      metrics of the last 7 days; the old "Focus" hours are gone.
- [x] **Phase 7 – Cleanup.** Remove MD3 tokens, `MaterialIcon`, Material
      Symbols CSS and font link, old `bg-dots`/`timeline-progress` CSS.
      Remove unused `components/ui/sidebar.tsx`, `hooks/use-mobile.ts` and
      the `next-themes` dependency (no longer imported).
      Grep check: no `MaterialIcon`, no `--t-`, no `rgba(` in `.tsx`.
      Done 2026-12-21. The app no longer loads anything from Google Fonts.
- [x] **Phase 8 – Audit.** Run the pre-delivery checklist (section 7) on
      every screen, both themes. Fix findings. Open PR.
      Done 2026-12-21, except the pull request. Every route was measured at
      375, 768, 1024 and 1440 px in both themes: text contrast, target size,
      accessible names, overflow, headings and leftover English. Keyboard
      focus was checked on the main screens. Fixed: the view tabs and the
      mission menu button were smaller than 44 px, the tab panel had no focus
      ring, and unknown addresses and crashes showed the router's English
      text (`components/layout/FallbackScreen.tsx`).

---

## 6. Icon mapping (Material Symbols → lucide)

Names verified against `lucide-react@0.543.0`. Fill in as icons are migrated.
Reuse an existing row before adding a new one.

| Material Symbol | lucide-react |
| --- | --- |
| `add` | `Plus` |
| `arrow_back` | `ArrowLeft` |
| `person` | `User` |
| `brightness_auto` | `SunMoon` |
| `light_mode` | `Sun` |
| `dark_mode` | `Moon` |
| `check` | `Check` |
| `done_all` | `CheckCheck` |
| `visibility` | `Eye` |
| `check_circle` | `CircleCheck` |
| `sticky_note_2` | `StickyNote` |
| `edit_note` | `SquarePen` |
| `description` | `FileText` |
| `today` | `Swords` (Misiones) |
| `calendar_view_day` | `CalendarDays` |
| `calendar_month` | `Repeat` (Rutinas) |
| `insights` | `ChartColumn` |
| `pending_actions` | `Clock` |
| `play_arrow` | `Play` |
| `skip_next` | `SkipForward` |
| `error` (fallida) | `CircleX` |
| `visibility_off` | `EyeOff` |
| `notifications_active` | `BellRing` |
| `delete` | `Trash2` |
| `edit` | `SquarePen` |

---

## 7. Pre-delivery checklist (per screen)

- [ ] Text contrast ≥ 4.5:1, UI component and focus contrast ≥ 3:1, both
      themes, measured without glow
- [ ] Visible focus ring on every interactive element; keyboard reaches all
- [ ] Touch targets ≥ 44×44 px, ≥ 8 px apart
- [ ] Icon-only buttons have `aria-label`; decorative icons and corner
      brackets `aria-hidden`
- [ ] State not conveyed by color or glow alone
- [ ] Glow budget respected (one glowing group per region); body text never
      glows
- [ ] No horizontal scroll at 375 px; checked at 375, 768, 1024, 1440 px
- [ ] Floating menu button does not cover the end of the content; safe-area insets respected
- [ ] Loading, empty and error states present; skeletons reserve space
- [ ] Reduced motion: no window-open, stagger or flash animations
- [ ] No raw hex, `rgba()`, or inline glow shadows in components
- [ ] lucide icons only, consistent sizes and stroke
- [ ] Reviewed in light first, then dark
- [ ] All copy in Spanish, game voice per glossary (section 3.9), every
      window has a plain subtitle, no user data reworded

---

## 8. Open questions

None.

Resolved (2026-10-30): default theme is light; light theme stays and is the
primary experience; full game voice; timeline is a toggle inside Misiones;
product name is Cosmica Tasktracker.

---

## 9. Decision log

| Date | Decision | Reason |
| --- | --- | --- |
| 2026-10-30 | ~~Soft minimalism, amber + green palette, Plus Jakarta Sans~~ | First draft. Superseded the same day by the console brief below |
| 2026-10-30 | Creative direction: player System console inspired by *Solo Leveling* | User brief |
| 2026-10-30 | Style: HUD / Sci-Fi FUI with a glow budget | Skill style match for the brief; budget keeps the focus that the current "glow everywhere" look lacks |
| 2026-10-30 | Azure/cyan system blue on near-black navy; teal success, amber warning, red alert | Matches System windows; skill HUD palette (`#3B82F6`) shifted toward azure; separate state hues so states differ by more than brightness |
| 2026-10-30 | `--primary-text` separate from `--primary` | Same token pattern in both themes; light primary needs a darker text tone |
| 2026-10-30 | `--input` brighter than `--border` | Form controls need 3:1; decorative frames do not |
| 2026-10-30 | ~~Light theme kept as "blueprint" variant with glow off~~ | Superseded below |
| 2026-10-30 | Light theme is the primary experience, with soft glow; dark is secondary | User: most users use light mode |
| 2026-10-30 | New users default to light theme; stored preferences kept | User decision; existing users keep their choice |
| 2026-10-30 | No `text-glow` in light theme | Text-shadow on light backgrounds blurs text |
| 2026-10-30 | Orbitron (display) + Exo 2 (body) instead of skill's Share Tech Mono + Fira Code | Monospace body text reads poorly in long Spanish copy; Orbitron + Exo 2 is the skill's own futuristic pairing and keeps body readable |
| 2026-10-30 | Ignore skill's "Immersive/Interactive Experience" pattern | It is a landing-page pattern; this is an authenticated app |
| 2026-10-30 | CSS transitions, no GSAP; no blinking/glitch | Not a dependency; flicker hurts readability and can trigger vestibular/seizure issues |
| 2026-10-30 | lucide-react only, stroke 1.75 | Already installed; SVG, no blocking icon font; thin stroke matches 1 px HUD lines |
| 2026-10-30 | Bottom nav (mobile) + sidebar (desktop); FAB create-only | Destinations were hidden in the FAB menu with no location indicator |
| 2026-10-30 | ~~Plain nav labels, game voice in window titles~~ | Superseded below |
| 2026-10-30 | Full game voice everywhere (nav, buttons, states, toasts) with a fixed glossary | User decision |
| 2026-10-30 | Every window keeps a plain Spanish subtitle; buttons keep clear verbs | Game terms like "Habilidades" or "Itinerario" alone do not say what a screen does |
| 2026-10-30 | Re-theme via legacy remap first, migrate class names per screen | Keeps the app working at every commit |
| 2026-10-30 | Timeline is a Lista / Línea de tiempo toggle in Misiones, stored in `?vista=`; `/dashboard/` redirects | User decision; search param keeps deep links and back button working; redirect keeps old links alive |
| 2026-10-30 | Product name: Cosmica Tasktracker (frontend, PWA manifest, push title, README) | User decision; ends the Routine Ritual / Cosmica split |
| 2026-10-30 | Live-changing numbers use Exo 2 `tabular-nums`, not Orbitron | Orbitron has no tabular figures; changing counters would jitter |
| 2026-10-30 | No scanlines | Noise behind text; grid is enough texture |
| 2026-10-30 | Lista / Línea de tiempo toggle in the window body, not the title bar | Title bar cannot fit title and two tabs at 375 px |
| 2026-10-30 | Priority shown as left bar color plus screen-reader text | Color alone failed the "not by color only" rule |
| 2026-10-30 | Desktop sidebar is a plain `<aside>`, not shadcn `Sidebar` | Provider, collapse, cookie and shortcut add weight with no use here |
| 2026-10-30 | No `SystemMessage` wrapper; style `Toaster` globally, prefix by toast type, top-center | All existing toast calls get the look with zero call-site changes; top-center avoids bottom nav and FAB |
| 2026-10-30 | Glow shadows reference `--glow` inside the utility, alphas per theme | Lets alert/success windows and toasts re-tint glow with one variable |
| 2026-10-30 | `surface-container-lowest` aliases to `card`, not `background` | Old light value was white; keeps inputs and wells on white in the primary theme |
| 2026-12-21 | Features and backend changes from `main` are in scope; the look stays | User decision; replaces "No behavior changes" |
| 2026-12-21 | Phases 4–6 restyle each screen and add its features together | User decision; each screen is touched once |
| 2026-12-21 | `dismissed` is "Descartar por hoy" / "Descartada" | User decision; clear without game knowledge, distinct from "Abandonar misión" (delete) |
| 2026-12-21 | A started task keeps `in_progress` on the server | User decision; before, loading the day reset it, so "Iniciar" had no lasting effect |
| 2026-12-21 | Owner switcher on Misiones, Itinerario, Habilidades and Estado | User decision; `/shared/$userId` selects the ally and stays as entry point |
| 2026-12-21 | Merge `main` with its backend and this branch's whole frontend | User decision; `docs/redesign-apple.md` describes the frontend that this one replaces |
| 2026-12-21 | Floating menu replaces the phone bottom bar; the sidebar stays from `md` up | User decision: use the approach of the Apple redesign. The marked item and the top bar title answer the "no location indicator" problem of the first menu |
| 2026-12-21 | `/agenda` opens on today; its week strip opens into the month in place | User decision: work like the date selector of `main`. Swipe or arrows change the week; with the month open, the arrows change the month and keep the day number. The notes keep their month screen |
| 2026-12-21 | Toasts move from top-center to bottom-left, beside the floating menu button | User decision; at the top they covered the date picker, and in `main` they cover the floating button |
| 2026-12-21 | A note opens in a reading screen, `/notes/$id`; its card shows at most 6 lines | User request: read a note without the edit form. A route gives long notes the whole screen and works with the back button |
| 2026-12-21 | The service worker file is `service-worker.ts`, the name that `main` uses | Installed clients check `/service-worker.js` for updates. With another name they keep the old cached app after a release |
| 2026-12-22 | New screen `/character` ("Personaje") with a 3D character and a sheet of example values | User request. The real values are decided later; they live in `frontend/src/lib/character.ts` |
| 2026-12-22 | Character skills are "Talentos", not "Habilidades" | "Habilidad" already means a routine |
| 2026-12-22 | three.js loads only when `/character` opens, and the service worker does not precache it | It is as large as the rest of the app's code. `frontend/scripts/checkBundle.mjs` fails the build if this breaks |
| 2026-12-22 | Models are compressed with 16-bit positions: `gltf-transform meshopt in.glb out.glb --level high --quantize-position 16` | The default 14 bits hide the pupils, which sit just above the iris |
| 2026-12-22 | Assets are precompressed with brotli and served by Caddy 2.11 | Caddy does not compress `.glb` on its own. Caddy 2.10 answers precompressed files with 206, which stops the service worker from installing |
| 2026-12-22 | On phones and tablets the 3D character shrinks into the upper right corner as the page scrolls. Its room fades out, then the character grows a little | User decision. It has no frame or background, so the stats stay readable around it. It follows the scroll directly: an added easing made it lag and cover the stats |
| 2026-12-22 | A superadmin assigns a 3D model to an account at `/admin/characters`, linked from the profile and absent from the menu. Players cannot change theirs | User decision. The screen does only this. Each account has at most one model; see `docs/character-models.md` |
