# WorkTrack

A personal task and time tracker in one page (`index.html`). You can browse your tasks as a list or as a board, track time on them, and see reports. Data is stored per account in Supabase (`settings`, `tasks`, `comments`, `time_entries`, `activity`, `reminders`), and the page runs straight from GitHub Pages.

`cli/` holds `wt`, a command-line client that reads and writes the same tables. See [cli/README.md](cli/README.md).

## What it does

- **Tasks:** subtasks, priorities, projects, tags, start and due dates, estimates, a description and a URL. Comments and an activity history are kept on each task.
- **Views:** a list with grouping, sorting, filters and column layouts, and a board you can drag cards across. Filters show as chips; save a set of filters, grouping, sort and layout as a named view, shown as a tab and in the sidebar and synced to your account. Delete a view from its ⋯ menu, from the trash button on its sidebar row, or under Settings → Saved views.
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

## Roadmap

These features are planned but not built yet. When one ships, remove it here and add a Changelog entry.

### 1. Edit tracked time

- Change the **start and end time** of any time entry, from a timer or added by hand. You can do it from the task's time list or the Reports timeline.
- While you edit, the new duration updates. An end before the start is refused, and you get a warning if the entry overlaps another one.
- Change the start time of the **running** timer, for when you forgot to start it.
- Split an entry in two, or delete it.
- Each edit is written to the task's activity, for example "Time edited: 10:00–11:30 → 10:15–11:30".
- **Stored:** `time_entries.started_at` and `ended_at` are updated in place, with an `edited_at` column added.

### 2. Shared projects and assignees

You share a **project**, not single tasks. Everyone on a shared project uses the same statuses. The owner sees every task in it. What members see depends on the project's visibility setting, and by default it's only the tasks they created or are assigned to. Your views and settings stay your own.

**What's shared**
- **Members:** the owner creates a project and adds people by email. They need a WorkTrack account.
- **Statuses:** the project has one status list, used by every task in it and seen the same by everyone. Your personal projects keep your own statuses.
- **Assignees:** a task gets a list of people, chosen from the project's members. **Assigned to me** works as a filter in your own views.
- **Time:** each person logs their own time on the tasks they can see.

**Project visibility** (the owner sets it in the project's settings, like a CRM module's default sharing)

| Setting | What members get on tasks they didn't create and aren't assigned to |
|---|---|
| **Own and assigned** (default) | Nothing: those tasks are hidden |
| **Everyone can view** | Read-only access |
| **Everyone can edit** | Full access, the same as on their own tasks |

Changing the setting applies to every task in the project straight away.

**Read-only sharing**
- **Viewer members:** when you add someone to a project, you choose **Editor** (the default) or **Viewer**. A viewer sees the same tasks an editor would under the project's visibility setting, but read-only everywhere, even on tasks they're assigned to. A viewer can't create tasks.
- **Sharing one task read-only:** from a task's **Share** menu, add a project member as a viewer without assigning them. This is how you show a task to someone when the visibility is *Own and assigned*. It's listed on the task as **Viewers**, separate from **Assignees**.
- **What read-only means:**
  - You can see the task, its subtasks, comments, activity and time, and you get its updates.
  - You can add comments, but you can't edit other fields, change the status, log time or start the timer on it.
  - Fields show as locked. The task is left out of bulk edits and moves, and status automations don't fire for you on it.

**Who sees which tasks**
- **Owner:** every task in the project, with full access, including subtasks, comments, activity and time, and its updates.
- **Member:** tasks they created or are assigned to, with full access (read-only for a viewer member). Tasks shared with them read-only. Other tasks, as the project's visibility setting allows. Assigning someone shows them the task, and unassigning them takes that access away again, unless they created the task or another rule still covers it.
- **More than one rule:** when several rules apply to the same task, the one that gives the most access wins. The exception is a viewer member, who never gets more than read-only.
- **Subtasks:** you get the same access to a subtask as to its parent, unless a rule on the subtask itself gives you more. When you can see a subtask but not its parent, the parent's title shows as a read-only breadcrumb.
- **Relationships:** a link to a task you can't see shows as "a task you can't see", without its title.
- **Reports:** the owner can see everyone's time on the project. A member sees everyone's time on the tasks they can see, including read-only ones.
- **Assignee picker:** every member can see the project's member list, so they can assign one another.

**What stays per person:** saved views, filters, grouping and layout, appearance, automations, reminders, the timer and Reports.

**What stays private:** tasks outside a shared project.

**Who can do what**
- **Owner:** edits the project, its statuses and its visibility setting, adds and removes members, changes a member between Editor and Viewer, and deletes the project.
- **Editor members:** create tasks, and edit, comment on and log time to the tasks they have full access to. They can share a task they have full access to read-only with another member.
- **Viewer members:** read and comment only.
- **Removing a member:** they lose access, but their time and comments stay on the tasks, and they're removed as assignees. The tasks they created stay in the project, visible to the owner.

**Notifications:** you're told when someone assigns you, comments on a task you're on, or changes its status. They show in an inbox next to the reminders bell.

**Edge cases**
- **Moving a task into or out of a shared project:** see item 3.
- **Automations:** your rules can name statuses that a shared project doesn't have. Rules match statuses by name, and a rule can be limited to one project.
- **Boards across projects:** different projects can have different statuses. Columns are grouped by status name, or you limit the board to one project.

**What has to change underneath**
1. **Projects get their own table.** Today projects and statuses are lists inside each person's `settings` row, and a task names its project as text.
   - New `projects` table: `id`, `owner_id`, `name`, `statuses`, `visibility` (`own` | `view` | `edit`).
   - New `project_members` table: `project_id`, `user_id`, `role` (`editor` | `viewer`).
   - New `profiles` table: `id`, `email`, `name`, so members can be shown and invited.
   - `settings.projects` and `settings.statuses` move there once, on upgrade.
2. **Tasks get a `project_id` and new access rules.** Tasks are keyed by `(user_id, id)`, and each person can read only their own rows. A `task_access` table (`task_id`, `user_id`, `level`: `assignee` | `viewer`) holds both assignees and read-only shares.
   - Reading and writing get separate rules, worked out by one database function, `task_access_level(task, user)`, which returns `none`, `view` or `edit`.
   - The **read** rule on `tasks` allows anything above `none`.
   - The **update** rule allows only `edit`. **Insert** needs an editor member or the owner. **Delete** needs the owner or the task's creator.
   - `comments` can be added with `view` or `edit`. `time_entries` and `activity` follow the task: they can be read with `view` and written with `edit`.
   - The function also applies the subtask rule (access to a parent covers its subtasks) and the viewer-member limit.
   - Every row keeps the `user_id` of the person who created it.
3. **Saving changes from whole snapshots to single rows.** This is the biggest piece, and it has to come first.
   - Today the app diffs everything it loaded against what it last saved. It writes every changed row with the signed-in user's id, and deletes any row that is missing locally.
   - Once data is shared, one person's stale tab would delete or overwrite other people's rows and take them over.
   - Saves have to send only what this person changed, and other people's changes arrive through Supabase Realtime, without a refresh.
   - This also fixes the current problem of an open tab overwriting newer edits, for example ones made with `wt`.
4. **Migration:** a one-time SQL file, like `reminders.sql`.

### 3. Move tasks to another project

- **What you can move:**
  - one task, from its detail panel;
  - several tasks, by selecting them in a list or board;
  - every task in a project at once, from the project's ⋯ menu in Settings → Projects.
- **Subtasks go with their parent.** A subtask moved on its own leaves its parent and becomes a top-level task in the new project.
- **Statuses are matched before anything moves.** If the target project has a different status list, a preview shows each status beside the one it will become. Statuses are matched by name, otherwise set to the first open status, and you can change any of them in the preview.
- **What moves with the task:** comments, activity, time entries, relationships and reminders. The task's activity records the move, for example "Moved from Website to Mobile app".
- **Shared projects (item 2):**
  - Moving a task into a shared project shows it to that project's owner and to its assignees.
  - Moving a task out removes it from their view. You're asked to confirm first, and only the owner or the task's creator can do it.
  - Assignees who aren't members of the target project are removed, and the preview lists them.
- **Emptying a project:** after you move all its tasks out, you're offered the option to delete the project.
- **Undo:** a toast after the move undoes the whole batch.
- **`wt`:** `wt move <id…> --project <name>`, with the same status matching. It shows a dry run unless you pass `--apply`.

### 4. More ideas

**Time**
- Forgotten-timer guard: when a timer has run past a set number of hours, or past midnight, you're asked whether to trim it.
- A weekly timesheet: a grid of tasks by days, with the hours editable in place.
- Estimate against actual time, on the task and in Reports.
- Billable time and an hourly rate per project, with billable totals in Reports.

**Tasks**
- Recurring tasks, for example every Monday or on the 1st of each month.
- Checklists inside a task.
- Attachments, stored in Supabase Storage.
- @mentions in comments, once projects can be shared.
- Bulk edit: select several tasks and change their status, project, due date or assignee together.
- Task templates.
- A trash: deleted tasks stay restorable for 30 days.

**Views**
- A calendar view by due date.
- A **Today** view: due today, overdue, and the task whose timer is running.
- Search that also covers comments.

**Data and reliability**
- Don't save default settings when loading settings returns nothing, so a failed load can't overwrite your real settings.
- Restore from the JSON export.
- A CSV import for other trackers in the app, built from the ClickUp importer.
- Keep edits queued while offline and save them once you're back online.

**Reach**
- A phone layout, and installing WorkTrack as an app (PWA).
- A calendar feed (ICS) of due dates and reminders.

## Changelog

Add an entry here with every change: the date, what changed for users, and anything stored differently.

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
