# wt — WorkTrack from the command line

A small Node CLI that signs in to WorkTrack's Supabase project as you and reads or writes the same
tables the web app uses (`settings`, `tasks`, `comments`, `time_entries`, `activity`). Every change also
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
| `wt list [--status S] [--project P] [--due DAY\|overdue] [--all] [--json]` | Tasks; finished ones hidden unless `--all` or `--status` |
| `wt search <text> [--open] [--json]` | Tasks whose id, title, description or URL contains the text |
| `wt show <id> [--json]` | One task with its comments, time entries and activity |
| `wt statuses` | Your statuses and projects |
| `wt add "<title>" [--project P] [--status S] [--priority P] [--parent ID] [FIELDS] [--json]` | Creates a task with the next `CU-n` id |
| `wt edit <id> [--title T] [--parent ID\|none] [--priority P] [--project P] [FIELDS]` | Changes fields, logged in the task's activity as the app does |
| `wt status <id> "In Progress"` | Moves a task (status name or id), then runs your status rules |
| `wt comment <id> "<text>"` | Adds a comment |
| `wt link <id> <other-id> [--blocks \| --waiting-on]` | Relates two tasks: *Related to* by default, or *Blocks* / *Waiting on*. Replaces an existing relationship |
| `wt unlink <id> <other-id>` | Removes the relationship |
| `wt delete <id> --yes` | Deletes a task with its subtasks, comments, time and activity. Without `--yes` it only lists what would go |

FIELDS: `--description TEXT` or `--description-file PATH`, `--start-date DAY`, `--due DAY`, `--url URL`.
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
| `wt time [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]` | Time logged per task in a range (default today) |

`wt whoami` and `wt logout` do what they say.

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

## Keeping it in sync with the app

`lib/rows.mjs` mirrors the row shapes and rules in `index.html`: `snapshot()` / `loadAll()`, `nextId()`,
`log()`, the timer and status rules, and the relationship rows. If those change, update it there.
`npm test` checks the row builders, the timer and rule logic, and how relationships are read back.
