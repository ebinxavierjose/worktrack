# wt — WorkTrack from the command line

A small Node CLI that signs in to WorkTrack's Supabase project as you and reads or writes the same
tables the web app uses (`settings`, `tasks`, `comments`, `time_entries`, `activity`, `reminders`). Every change also
writes the activity entry the app would write, so it shows up in the task's history.

## Setup

Needs Node 18 or newer and a WorkTrack account (create one in the web app).

```bash
cd cli
npm install
./wt.mjs login        # prompts for email and password (hidden)
```

The session (not the password) is saved to `~/.config/worktrack/session.json`, readable only by you.
Set `WORKTRACK_CONFIG_DIR` to keep it somewhere else. `npm link` puts `wt` on your PATH.

## Commands

`wt help` prints the full list.

**Tasks**

| Command | What it does |
|---|---|
| `wt list [--status S] [--project P] [--priority P] [--tag T] [--parent ID] [--due DAY\|overdue] [--all] [--json]` | Tasks; finished ones hidden unless `--all` or `--status`. `--parent` lists one task's subtasks |
| `wt search <text> [--open] [--json]` | Tasks whose id, title, description or URL contains the text |
| `wt show <id> [--json]` | One task with its comments, time entries and relationships; `--json` adds the activity |
| `wt statuses` | Your statuses and projects |
| `wt add "<title>" [--project P] [--status S] [--priority P] [--parent ID] [FIELDS] [--json]` | Creates a task with the next `CU-n` id |
| `wt edit <id> [--title T] [--parent ID\|none] [--priority P] [--project P] [FIELDS]` | Changes fields, logged in the task's activity as the app does |
| `wt status <id> "In Progress"` | Moves a task (status name or id), then runs your status rules |
| `wt comment <id> "<text>"` | Adds a comment |
| `wt comment edit <id> <n\|cid> "<text>"` | Changes a comment. `n` is its number in `wt show`, or give the start of its id. Marked *(edited)* and logged as the app does |
| `wt comment delete <id> <n\|cid> --yes` | Deletes a comment. Without `--yes` it only shows which one |
| `wt link <id> <other-id> [--blocks \| --waiting-on]` | Relates two tasks: *Related to* by default, or *Blocks* / *Waiting on*. Replaces an existing relationship |
| `wt unlink <id> <other-id>` | Removes the relationship |
| `wt delete <id> --yes` | Deletes a task with its subtasks, comments, time and activity. Without `--yes` it only lists what would go |

FIELDS: `--description TEXT` or `--description-file PATH`, `--start-date DAY`, `--due DAY`, `--url URL`,
`--tags "a, b"` (`""` clears), `--estimate HOURS` (`none` clears).
DAY is `YYYY-MM-DD`, `today`, `+N` (days from today) or `none`.

**Time**

| Command | What it does |
|---|---|
| `wt timer` | The timer's task, running or paused, and this session's time. Applies the daily stop first |
| `wt timer start <id>` | Starts the timer on a task. Stops the one on another task |
| `wt timer pause \| resume \| stop` | Pause and stop log the time |
| `wt timer stop-at HH:MM \| off` | Daily stop for the running timer (off by default) |
| `wt log <id> 1h30m [--date YYYY-MM-DD] [--start HH:MM] [--note TEXT]` | Adds a manual time entry |
| `wt log <id> --from 10:00 --to 11:30 [--date …] [--note …]` | Same, by start and end time |
| `wt log edit <id> <n\|eid> --note TEXT` | Changes an entry's note (`--note ""` clears it). `n` is its number in `wt show`, or give the start of its id |
| `wt log delete <id> <n\|eid> --yes` | Deletes an entry and logs it in the task's activity, as the app does. Without `--yes` it only shows which one |
| `wt time [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]` | Time logged per task in a range (default today) |

**Reminders** (needs the `reminders` table from `reminders.sql` in the repo root)

| Command | What it does |
|---|---|
| `wt remind [list] [--all] [--task ID] [--json]` | Pending reminders grouped Overdue / Today / Tomorrow / Later; `--all` adds the last 30 done |
| `wt remind set <task> --at WHEN [--repeat R] [--note N]` | The task's reminder. A task has one: this replaces the current one (like the task panel's Reminder field) |
| `wt remind add [<title>] --at WHEN [--task ID] [--repeat R] [--note N]` | A reminder on a task, or a standalone one |
| `wt remind done <ref>` | Marks it done. A repeating reminder moves to its next time instead |
| `wt remind reopen <ref>` | Back to pending. A time already past is snoozed to about an hour ahead |
| `wt remind snooze <ref> 10m\|1h\|2h30m\|tomorrow` | Snoozes it (tomorrow = 9:00) |
| `wt remind edit <ref> [--title T] [--note N] [--at WHEN] [--repeat R] [--task ID\|none]` | Changes it, as the Reminders page's edit form does |
| `wt remind delete <ref> --yes` | Deletes it. Without `--yes` it only shows which one |

`<ref>` is the start of a reminder id (shown in `wt remind`) or the id of the task it is on. `R` is `none`, `daily`,
`weekdays`, `weekly` or `monthly`. `WHEN` is `+30m`, `+2h`, `+1d`, `today` / `tomorrow` with an optional `HH:MM`
(9:00 by default), a bare `HH:MM` (today), `YYYY-MM-DD HH:MM`, or `due[-N][@HH:MM]`: N days before the task's due
date at that time (9:00 by default). Due-date reminders move when the task's due date changes.

`wt whoami` and `wt logout` do what they say.

## Same side effects as the app

- `wt edit --project` also moves the task's subtasks to that project.
- `wt edit --due` moves pending reminders that follow the due date (e.g. "1 day before due"); with `--due none` they stop following it.
- `wt status` to a done status marks the task's pending reminders done. Moves made by a status rule don't, as in the app.

## Timer and status rules

One timer runs at a time, as in the app. Starting it on another task stops the current one. Time is
logged when the timer is paused, stopped, or cut off by the daily stop. The daily stop ends the entry
at the first stop time after it started, even if you only run `wt` days later.

Timer changes and `wt status` run the rules from the app's Settings > Automations, such as "the timer
starts in To Do → In Progress" or "the task moves to In Progress → start its timer". A move to a closed
status always stops the timer, and a move made by a rule sets off no other rule. `wt` prints what a
rule did.

If an account still has per-task timers saved by an older version of the app, `wt` refuses timer
commands until the account is opened once in the browser, which upgrades it.

## Relationships

`wt link` writes the same `linked` / `unlinked` activity rows the task drawer does, on both tasks, so
the app shows the relationship and the Blocked tag. `wt show` lists a task's relationships.

## Using it alongside the web app

Refresh the WorkTrack tab after making changes from the CLI. An open tab keeps its own copy of each
task, and if you then edit the same task there it saves that old copy over the CLI's change. The same
goes for the timer: after `wt timer`, an open tab still shows its old timer and can log that segment a
second time. Creating tasks in a stale tab and the CLI at the same moment can also produce the same
`CU-n` id.

Reminders add two more things to know:

- `wt remind` never fires a reminder, it only changes them. The open web app does the firing, so a reminder set for
  a time that has already passed shows up in the app as soon as it next looks.
- A tab that was open before the change keeps its own copy. If that tab fires a reminder you deleted from here, or
  saves after you marked one done, it writes its old copy back and the reminder returns. Refresh the tab first.

## Keeping it in sync with the app

`lib/rows.mjs` mirrors the row shapes and rules in the web app's `js/` files: `snapshot()` / `loadAll()`, `nextId()`,
`log()`, the timer and status rules, the relationship rows, and the reminder rules (`setTaskRem`, `remDone`, `remSnooze`,
`remReopen`, `remSave`, `nextRepeat`, `fmtWhen`). If those change, update it there.
`npm test` checks the row builders, the timer and rule logic, the reminder rules (repeats, snooze, replace, edit) and how relationships are read back.
