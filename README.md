# WorkTrack

A personal task and time tracker in one page (`index.html`). You can browse your tasks as a list or as a board, track time on them, and see reports. Data is stored per account in Supabase (`settings`, `tasks`, `comments`, `time_entries`, `activity`, `reminders`; one-time setup scripts: [`reminders.sql`](reminders.sql), [`closed_at.sql`](closed_at.sql)), and the page runs straight from GitHub Pages.

`cli/` holds `wt`, a command-line client that reads and writes the same tables. See [cli/README.md](cli/README.md).

## What it does

- **Tasks:** subtasks, priorities, projects, tags, start and due dates, estimates, a description and a URL. Comments and an activity history are kept on each task.
- **Views:** a list with grouping, sorting, filters and column layouts, and a board you can drag cards across. Filters show as chips: status, priority, project and tag (each with "is not"), and due, start, created, updated and closed dates (presets or a custom range). Save a set of filters, grouping, sort and layout as a named view, shown as a tab and in the sidebar and synced to your account.
- **Relationships:** link tasks as *Related to*, *Blocks* or *Waiting on*. You can also move a task under a parent or back to the top level. A task waiting on an open task shows a **Blocked** tag.
- **Timer:**
  - One timer runs at a time, with Start, Pause, Resume and Stop.
  - Starting it on another task stops the one that's running.
  - **⌘K / Ctrl K** opens the quick switcher: find a task, press Enter to start its timer.
  - You can also add time by hand, as manual entries.
- **Reminders:** general reminders, or reminders linked to a task, with snooze, repeats and an optional link to the task's due date. They fire while WorkTrack is open in a tab. See [Reminders](#reminders).
- **Reports:** time by task, or as a timeline, over a date range.
- **Settings:** statuses (fully customisable), automations, projects, appearance and a JSON export.

## Automations (Settings → Automations)

A rule reads: **When** *trigger* **and the task is in** *status* **→** *action*. You can turn each rule on or off, reorder rules and delete them. When several rules match, the first one in the list runs. A status change made by a rule doesn't set off other rules.

| Trigger | What the rule can do |
|---|---|
| The timer starts or resumes | Move the task to a status (e.g. To Do → In Progress) |
| The timer is paused | Move the task to a status (e.g. In Progress → Paused) |
| The timer is stopped | Move the task to a status |
| You start a timer on another task | The running timer stops; move that task to a status (e.g. → Paused) |
| The daily stop ends the timer | Move the task to a status |
| The task moves to a status | Start, pause or stop its timer |

**Always on:** moving a task to a closed status (like Done) stops its timer.

**Daily stop (off by default):** this stops the running timer every day at a set time. The time logged ends at that hour, even if WorkTrack was closed then.

**New accounts start with these rules:**
- "Starts in To Do → In Progress", turned on.
- "Starts in Paused → In Progress", turned off.
- "Paused in In Progress → Paused", turned off.
- "Daily stop → Paused", turned off.

New accounts also get a **Paused** status.

**Stored as:** `settings.auto` = `{ rules: [{ id, on, when, from, to }], stopOn, stopAt }`.
- `when` is one of `start | pause | stop | switch | daily | enter`.
- For `enter`, `from` is the status the task moves to, and `to` is `start | pause | stop`.
- For the other triggers, `from` is the status the task must be in (`''` means any status), and `to` is the status to move it to.
- The older `on / from / to` keys are kept, so older copies of the page still work.

## Reminders

Open **Reminders** in the sidebar or press **R**. For a task, use the **Reminder** field in its detail panel (or press **R** while the panel is open).

- **General or task-linked.** A task has **one live reminder**: setting a new one, from the task panel or the Reminders page, replaces it. A task reminder with no title of its own shows the task's name.
- **When:** presets (in 30 min, in 1 hour, this evening, tomorrow 9 am, next Monday 9 am) or any date and time. From a task you can also pick *On due date, 9 am* or *1 day before due*; these follow the due date when it moves.
- **Repeat:** daily, weekdays, weekly or monthly. **Done** on a repeating reminder moves it to the next time.
- **When it's due:** a desktop notification (once you allow them), a short chime (can be turned off), a card in the corner with Snooze (10 min / 1 h / tomorrow 9 am) and Done, a red count on the bell in the top bar and in the sidebar, and the count in the tab title.
- **Only while WorkTrack is open**, in any tab, including background tabs. Reminders that came due while it was closed show as overdue the next time you open it.
- Each reminder notifies **once**, even with several tabs or devices open: the tab that sets `fired_at` first shows it.
- Closing a task (moving it to a closed status) marks its pending reminders done. Deleting a task deletes its reminders.

**Stored in** the `reminders` table (create it once with [`reminders.sql`](reminders.sql)): `remind_at` is the scheduled time (the next occurrence for repeats), `snooze_until` overrides it while snoozed, `anchor = 'due'` with `anchor_days` / `anchor_time` links it to the task's due date, `fired_at` is when it last notified. If the table is missing, the rest of the app works as before and the Reminders page says how to add it.

## Changelog

Add an entry here with every change: the date, what changed for users, and anything stored differently.

### 2026-12-02: Closed date, date filters and "is not" (`r7-date-filters`)
- **Closed date:** a closed task now has a stored closed date, the last time it moved from an open status into a closed one. Reopening a task clears it, and moving between two closed statuses keeps it. The task drawer shows it, and a new **Closed** column shows and sorts by it.
- **Created column:** shows and sorts by the date a task was created. Created and Closed are off by default. Turn them on under Columns.
- **Date filters:** Due date, Start date, Date created, Date updated and Date closed. Presets include today, yesterday, this, last or next week, last 7 or 30 days, and this or last month. Due and start dates also have "has a date" and "no date", and Date closed has "not closed". Each date filter also takes a custom range, or just a From or To date. Weeks start on Monday. Picking a Date closed filter turns off Hide closed tasks, and turning on Hide closed tasks removes a Date closed filter.
- **"is" / "is not"** on Status, Priority, Project and Tag. Tag also has **No tags**, or **Has tags** with "is not".
- **Stored differently:**
  - **New column `tasks.closed_at`** (`timestamptz`, null while the task is open). Run [`closed_at.sql`](closed_at.sql) once in the Supabase SQL Editor.
    - Until it has run, the app shows a notice on load, works the date out from the `activity` status rows, and saves nothing new.
    - The first load after it has run fills `closed_at` for tasks that are already closed, from their status history, and saves it.
    - On every save the app also repairs `closed_at` from the status history. This covers changes made without setting it: `wt status` in the CLI, an older copy of the page, or a status marked closed in Settings. Those tasks get the right value the next time the app is open.
  - **Older copies of the page and the CLI** leave `closed_at` as it is.
  - **List settings and saved views** have two new keys. `dates` holds the date filters other than due, for example `{ closedOn: 'last7' }`. `not` holds the inverted fields, for example `{ status: true }`. `due` also accepts the new presets and `range:FROM:TO`. Views saved before this change read as having neither.
  - **Column settings:** `settings.views.<view>.show` lists the columns that are off by default and have been turned on.
  - **Older copies of the page** ignore the new keys and columns. On a `due` value they don't know (a new preset or a range), they show every task. Because they ignore `not`, they read an "is not" filter as "is".
- New tasks made while a "Project is not" filter is on go to the first other project, so they stay in view.

### 2026-12-02: New tasks are due today (`due-today`)
- A task created with **New task**, **T**, a board column's **New task** or the quick switcher starts with today as its due date. Change or clear it in the task panel. Subtasks and `wt add` are unchanged (no due date unless given).

### 2026-12-01: `wt` gets the timer, status rules and relationships (`r6-cli-timer`)
- **Timer:** `wt timer`, `wt timer start <id>`, `pause`, `resume`, `stop` and `stop-at HH:MM|off`, with one timer at a time and the daily stop, as in the app.
- **Status rules:** `wt status` and the timer commands run the rules from Settings > Automations and print what a rule did. A closed status always stops the timer.
- **Relationships:** `wt link <id> <other> [--blocks | --waiting-on]` and `wt unlink` write the same activity rows as the task drawer, and `wt show` lists them.
- **Also new:** `wt search`, `wt edit`, `wt delete`, `wt list --due`, and `--description`, `--start-date`, `--due` and `--url` on `wt add` and `wt edit`.
- No change to the app or to storage. Tests cover the timer, rule and relationship logic (`npm test` in `cli/`).

### 2026-12-01: New look (`r5-new-look`)
- **Colours:** a neutral base with one ink-blue accent for buttons, selection, filter chips and focus rings, in light and dark. The purple is gone.
- **Timer colours:** green means a timer is running and amber means it's paused, on the timer bar, the task's row or board card, its tracked time and the row's timer button. Nothing else uses them: due today is now bold text, the unsaved-view dot is blue, the saving dot is grey, the subtask progress bar and Done reminders are blue and grey, and the Resume button is green.
- **Type:** Fira Sans for text and Fira Code for task IDs, the timer clock, tracked time, time-entry durations and counts, loaded from Google Fonts. If they're blocked, the system fonts are used.
- **Sidebar:** a light grey tint (dark grey in dark mode) sets it apart from the page.
- **Logo:** a clock on a dark tile replaces the purple-to-pink diamond. A dot on it shows the timer state (grey, green or amber) in the sidebar, and the tab icon now has a paused state too.
- **Contrast:** secondary text is darker (5.6:1 in light, 7.3:1 in dark, up from 3.6:1). All text the app colours itself passes 4.5:1 in both themes; priority labels are lightened in dark mode. Status pills use the colours you set in Settings, and some of the defaults (white on In Progress blue, Done green, Paused amber) are still below 4.5:1.
- **Phones (640px and below):** the sidebar becomes a menu button that slides it over the page. Tapping a link, the backdrop or Esc closes it, and it can't be tabbed into while closed. The timer bar takes its own row, and Pause, Resume and Stop become icon buttons.
- **Defaults:** priority colours changed for everyone (Urgent red, High orange, Normal ink blue, Low and None grey), since priorities aren't saved. New accounts get a teal In Review status. Existing accounts keep the status colours they set.
- No storage change.

### 2026-12-01: Saved views and filter chips (`r3-saved-views`)
- **View tabs** above the list: All tasks, your saved views, and **+ View**. A view keeps its search, filters, grouping, sort, subtask mode and List/Board choice.
- Changing an open saved view shows a dot on its tab and **Unsaved changes** with Save and Revert. The ⋯ menu renames, reorders or deletes it (delete asks for a second click).
- All tasks remembers its own filters while you're in a saved view. On All tasks, **Save as view** appears once a filter is set.
- **Filter chips** replace the five filter dropdowns and the Show closed checkbox. **+ Filter** adds Status, Priority, Project, Tag, Due date or Hide closed tasks; each chip opens to edit and ✕ removes it.
- Saved views also appear in the sidebar under **Views**, and in the quick switcher as "Open view: …".
- **Stored as** `settings.auto.savedViews` = `[{ id, name, state: { q, status, priority, project, tag, due, showDone, group, sorts, subMode, layout } }]`, synced with your account. Older copies of the page and `wt` keep the key when they save. The open view and All tasks' filters are kept per browser in `wt-prefs` (`view`, `allState`).
### 2026-12-01: One reminder per task, set from the task panel (`task-reminder`)
- The task drawer's Reminders section is replaced by a **Reminder** field under the dates. It opens a picker with due-date presets, quick times, a custom date and time, repeat and a note, plus Update and Remove. **R** in an open task opens it.
- A task now has at most one pending reminder. Setting another (from the panel or the Reminders page) replaces it; the Reminders page says so before you save.
- No change to how reminders are stored.

### 2026-12-01: Reminders (`reminders`)
- New **Reminders** page, bell in the top bar, **R** shortcut, a Reminders section in the task drawer, a bell on list rows and board cards, and quick-switcher actions (*Go to Reminders*, *New reminder*).
- Reminders fire while WorkTrack is open: desktop notification, chime, a card with Snooze and Done. Repeats, snooze, and reminders that follow a task's due date.
- Closing a task completes its reminders; deleting a task deletes them. The JSON export includes reminders.
- **Stored differently:** new `reminders` table. Run `reminders.sql` once in the Supabase SQL Editor. No change to existing tables. The CLI is unaffected.

### 2026-12-01: Parent task moved into Relationships (`r1-relationships`)
- The task drawer no longer has a separate Parent task row. The parent is now the first group under Relationships, **Subtask of**, with **Move to top level** on its row. A task with subtasks shows a **Parent of** line that jumps to its Subtasks section.
- The relationship type menu now lists Subtask of first, and only offers kinds the task can take.
- Fixes the Parent task row overlapping Created and Last updated in the properties grid.
- No storage change. The parent is still `tasks.parent_id`, logged as before.
### 2026-12-01: Quick switcher (`r2-quick-switcher`)
- Press **⌘K** (Mac) or **Ctrl K**, or click the timer bar, to find a task by ID, title, tag or ClickUp link. **Enter** starts its timer and **Shift Enter** opens it.
- With nothing typed, it lists the timer's task, the tasks you tracked most recently, then recently updated ones, and timer actions.
- Type `>` for actions: pause, resume or stop the timer, new task, go to Tasks, Reports or Settings, and switch light or dark mode.
- The task dropdown in the idle timer bar is replaced by the switcher, and the running timer gets a **Switch** button. Status rules run as they do from the buttons.
- No storage change.

### 2026-12-01: Filters stay after a refresh (`persist-filters`)
- Search, Status, Priority, Project, Tag and Due date filters are now remembered in the browser, next to the sort, grouping and layout it already kept. Before this, a refresh cleared them.
- After your data loads, a remembered filter is dropped if what it names no longer exists, such as a deleted status, a removed project or a tag no task has. This stops an old filter from hiding every task.
- Stored per browser in `localStorage` (`wt-prefs`), not in your account. Nothing in Supabase changes.

### 2026-12-01: One timer again, status rules, optional daily stop (`single-timer`)
- **Reverts per-task timers** (251ba9c): only one timer runs at a time, as before. `settings.timer` is back to `{ taskId, running, segStart, session }`.
- **Status rules:** the Automations card now holds a list of rules, as described above.
- **Daily stop is off by default.** It now applies only to the running timer, and the status move it makes is now a rule.
- **One-time upgrade when settings saved by the per-task version first load:**
  - If several timers were running, the one started last keeps running. The others are stopped and their time is logged, with a notice.
  - The "Timer runs" status flag is removed.
  - The old `pauseTo` and `stopTo` settings become rules that start turned off, and the daily stop is turned off.
  - A Paused status that already exists is kept.
- **CLI:** the `wt timer` commands and the rule handling were added to `cli/` later (`r6-cli-timer`, above).

### 2026-12-01: Task relationships (PR #4)
- Related to, Blocks and Waiting on links, set from the task drawer.
- Tasks can be moved under a parent or back to the top level.
- A Blocked tag shows in the list and on the board.
- Stored as `activity` rows of type `linked` and `unlinked` on both tasks. No schema change.

### 2026-12-01: Per-task timers, Paused status, daily stop (in PR #4, reverted above)
- Several timers could run at once, with a "Timer runs" flag on each status, a Paused status, and a daily stop at 19:00 that was on by default.

### 2026-12-01: Board view (PR #2)
- Board layout for Tasks: columns follow the list's grouping (status by default), and you drag cards between them.

### 2026-12-01: `wt` command-line client (PR #1)
- `cli/`: list, show, add, status, comment, log and time from the terminal.

### 2026-11-30: First version
- Single-page app with tasks, list view, timer, reports and settings, backed by Supabase.
