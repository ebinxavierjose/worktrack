# WorkTrack

A personal task and time tracker in one page. You can browse your tasks as a list or as a board, track time on them, and see reports. Data is stored per account in Supabase (`settings`, `tasks`, `comments`, `time_entries`, `activity`, `reminders`), and the page runs straight from GitHub Pages.

`cli/` holds `wt`, a command-line client that reads and writes the same tables. See [cli/README.md](cli/README.md).

## What it does

- **Tasks:** subtasks, priorities, projects, tags, start and due dates, estimates, a description and a URL. Comments and an activity history are kept on each task.
- **Views:** a list with grouping, sorting, filters and column layouts, and a board you can drag cards across. Filters show as chips: each picks a field, a condition (is, is not, has any/all/none of, contains, a date preset or range, more or less than N hours) and its values. Save a set of filters, grouping, sort and layout as a named view, shown as a tab and in the sidebar and synced to your account. Delete a view from its ⋯ menu, from the trash button on its sidebar row, or under Settings → Saved views.
- **Relationships:** link tasks as *Related to*, *Blocks* or *Waiting on*. You can also move a task under a parent or back to the top level. A task waiting on an open task shows a **Blocked** tag.
- **Timer:**
  - One timer runs at a time, with Start, Pause, Resume and Stop.
  - Starting it on another task stops the one that's running.
  - **⌘K / Ctrl K** opens the quick switcher: find a task, press Enter to start its timer.
  - You can also add time by hand, as manual entries.
- **Reminders:** general reminders, or reminders linked to a task, with snooze, repeats and an optional link to the task's due date. They fire while WorkTrack is open in a tab. See [Reminders](#reminders).
- **Reports:** pick what counts as work (Completed work, Everything, Status moves, Comments, Time logged, or your own mix) and a period you can step back and forward through. See time tracked, hours per day, and the matching tasks or a timeline, and export it as CSV.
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

## Code layout

There is no build step: `index.html` loads these files directly, and pushing to `main` publishes them.

| Path | What it holds |
|---|---|
| `index.html` | Page skeleton, the Supabase library and the list of files to load |
| `css/app.css` | All styles |
| `js/core/` | Helpers, state, time math, changes to tasks, navigation, browser preferences |
| `js/features/` | Timer and status rules, saved views, filters, reminders, sample data |
| `js/views/` | Sidebar and top bar, list, board, task drawer, reports, settings |
| `js/ui/` | Quick switcher and keyboard shortcuts, date picker, dropdowns, inline title edit |
| `js/sync.js` | Supabase sign-in, loading and saving |
| `js/main.js` | Startup |

The scripts share one global scope, so names must be unique across files. **Order matters in `index.html`:** code that runs while a file loads can only use files listed above it. Code inside functions can use any file. Add a `<script>` tag for each new file, and keep `main.js` last.

## Changelog

Add an entry here with every change: the date, what changed for users, and anything stored differently.

### 2026-12-28: `index.html` split into separate files (`split-index-html`)
- The styles and scripts moved out of `index.html` into `css/` and `js/`. See **Code layout** above. The code itself is unchanged, and so is how the app looks and works.
- No storage change.

### 2026-12-28: No more blank page when the CDN refuses a request
- The Supabase library now falls back to unpkg when jsDelivr doesn't serve it. Both copies are checked against the same hash.
- If neither loads, the page says so and offers a reload, instead of staying blank.
- No storage change.

### 2026-12-08: Filters with conditions, dates and more fields (`task-view-layout`)
- **Several values and "is not".** Project and Tag now take several values, like Status and Priority. Status, Priority and Project can be **is** or **is not**. Tag can be **has any of**, **has all of**, **has none of** or **has no tags**. The condition is a menu at the top of each chip.
- **Dates.** Due date gains Tomorrow, This week, Next week, This month, Has a due date and a **From / To** range. New date filters: **Start date**, **Created**, **Updated** and **Worked on** (time logged in that period, for timesheets). Created and Updated also take "**N or more days ago**", to find work nobody has touched. Weeks start on Monday, as in Reports.
- **Time tracked:** none, some, more than or less than a number of hours. In nested mode a parent counts its subtasks' time too, as the Tracked column does.
- **Text:** **Title**, **Description** and **URL** contain or don't contain some text. URL can also be set or empty, and Description empty.
- **Task level** (top-level tasks, subtasks, tasks with subtasks) and **Timer running**.
- **Find box** in the Project and Tag menus once they list more than 7 values: type to narrow, Enter ticks the first match, ↓ moves into the list.
- **+ Filter** lists the fields in groups. Esc closes a chip and returns to it. Closing a chip with nothing picked removes it.
- Clicking a project in the sidebar still shows just that project, replacing a several-project or "is not" Project filter.
- Filters are now remembered across a refresh in this browser for all of the above, and a saved view keeps them.
- The Overdue preset still leaves out closed tasks; the other date presets don't.
- **Stored:** a view's `state` (and the `wt-prefs` browser copy) gains `rules: [{ f, op, v }]`, for example `{ f: 'project', op: 'not', v: ['Mobile App'] }` or `{ f: 'updated', op: 'older', v: 14 }`. A filter that fits the original keys (statuses or priorities "is", one project, one tag "has any of", the five original Due presets) is still written to `status`, `priority`, `project`, `tag` or `due`. `rules` holds only what those keys can't. So an older copy of the page shows that view the same way, or with the new conditions left out (more tasks, never an empty list). An older copy that re-saves such a view drops its `rules`. Renaming or deleting a project or status updates `rules` in every view, as it does the original keys. `wt` doesn't read saved views, and it keeps `settings.auto` as it is.

### 2026-12-08: Filling in a task from the keyboard (`task-view-layout`)
- **Tab order in the task panel** now follows how you fill in a task: name → URL → description → Status, Priority, Project, Tags, dates, Reminder → **Start timer** → subtasks, relationships, time log → comments → the header buttons (Delete, Expand, Close). Before, Tab went from the URL straight to Start timer, so a stray Space could start the timer and stop the one running on another task. On wide screens nothing moves; in the narrow one-column layout the description now sits above the details card.
- **Delete is no longer the first stop.** The first Tab in an opened task, and Tab after Esc in a field, now reach the task name instead of Delete task, so Tab, Enter, Enter can't delete a task by accident.
- **Enter in the URL field** moves to the description (Enter in the name already moved to the URL). Before, it dropped focus onto the page.
- **The date picker works from the keyboard.** Enter on Start or Due date opens it on the selected day. ←/→ move a day, ↑/↓ a week, Page Up/Down a month, and Enter picks. Esc closes it and returns to the date field. Tab past the calendar closes it and moves on to the next field. Mouse use is unchanged.
- **New tasks:** a task made with **New task** or **T** and closed before anything was entered is removed, with a note saying so, instead of staying as "Untitled task". **Ctrl/⌘ Enter** saves the field you're in and closes the task; **Ctrl/⌘ Shift Enter** also starts another one. In the comment box Ctrl/⌘ Enter still sends the comment.
- Nothing is stored differently.

### 2026-12-03: Task drawer layout in the new look (`task-view-layout` merged with main)
- The roomier drawer and its keyboard and screen-reader access now use the new ink-blue look, Fira fonts and timer colours (green running, amber paused on the timer card).
- **Details** in the side panel gain the **Reminder** field. The parent task is no longer a Details row: it sits under **Relationships** as **Subtask of**, with **Move to top level**, and opens with Enter like the other related tasks.
- Status pills and badges keep the soft tint in the new palette; red text, the Overdue tag and the delete confirmations keep 4.5:1 in light and dark.
- Nothing is stored differently.

### 2026-12-03: Easier to read, and works with the keyboard and screen readers
- **Status pills** (in the drawer, the list and the board) now use a soft tint of the status colour with darker text, instead of white on a solid colour. This works for custom status colours too.
- **Contrast:**
  - Grey labels, red "overdue" and "Waiting on" text, amber "due today" text, priority text, placeholders and the purple buttons now all reach 4.5:1 in light and dark.
  - An overdue due date also says **Overdue**, so the colour isn't the only signal.
- **Keyboard and screen readers:**
  - The task drawer is announced as a dialog named after the task. Opening it moves focus into it, the page behind it can't be reached while it's open, and closing it returns focus to where you were.
  - Esc in a drawer field leaves the field; a second Esc closes the drawer.
  - Subtask rows, related tasks, the parent link and activity links open with Enter.
  - Section titles are real headings, the "saved/moved" notices are read out, and timer and subtask controls name their task.
  - Every button and link shows a focus ring.
- **Phones:** subtask and time-log rows stack (title on one line, details below), so the drawer no longer scrolls sideways.
- Nothing is stored differently.

### 2026-12-03: Roomier task view
- **New layout for the task drawer:** the title, description, subtasks, relationships and time log sit in the main column. The timer and the task details (status, priority, project, tags, dates, parent) move to a side panel on the right. Comments and activity sit below the main column.
- **Adapts to width:**
  - On a phone or a narrow window, everything stacks in one column, with the details card right under the title.
  - The default drawer is wider and shows two columns.
  - Full view on a wide screen adds a third column for comments and activity.
  - A larger text size switches to the stacked layouts sooner.
- **Fixes:**
  - The details grid no longer breaks around Parent task.
  - Long titles now wrap instead of being cut off.
  - The breadcrumb always keeps the task IDs visible.
- Nothing is stored differently.

### 2026-12-02: Reports redesign and easier view delete (`reports-redesign`)
- **Reports:**
  - The quick presets now show which one is active. The count-as-work boxes and status picks moved under **Customize**, which opens on its own when your settings match no preset.
  - **‹ ›** step to the previous or next period; weeks and months step whole. The range shows next to the period.
  - A summary panel shows time tracked, the average per day worked, and task, closed, event and comment counts beside a labelled hours-per-day chart.
  - The task table folds project and parent under the title, expands from a keyboard-reachable button, and stacks into rows on narrow screens.
  - The quick presets work again: the reminder panel's own `rpPreset` had replaced the Reports one, so they did nothing.
- **Saved views:** delete one from the trash button on its sidebar row (click twice) or from the new **Settings → Saved views** list, as well as from the ⋯ menu.
- Nothing is stored differently.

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
- **Stored as** `settings.auto.savedViews` = `[{ id, name, state: { q, status, priority, project, tag, due, showDone, group, sorts, subMode, layout } }]` (`rules` added 2026-12-08, see above), synced with your account. Older copies of the page and `wt` keep the key when they save. The open view and All tasks' filters are kept per browser in `wt-prefs` (`view`, `allState`).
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
- `cli/`: list, search, show, add, edit, status, comment (add, edit, delete), log (add, edit, delete), timer, link, delete, tags and estimates, reminders and time reports from the terminal.

### 2026-11-30: First version
- Single-page app with tasks, list view, timer, reports and settings, backed by Supabase.
