#!/usr/bin/env node
// wt — command-line client for WorkTrack. Signs in to its Supabase project as you
// and reads/writes the same tables the web app uses. Run `wt help`.
import { createClient } from '@supabase/supabase-js';
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline';
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_STATUSES, PRIORITIES, nextTaskId, resolveStatus, newTaskRow, activityRow,
  commentRow, resolveComment, commentEdit, commentDeleteData, resolveEntry, entryDeleteData, timeEntryRow, parseDuration, fmtDur, localMs, todayStr, parseDay, fieldChanges,
  normTimer, storedTimer, NO_TIMER, closeSegment, rulesOf, statusRule, timerActionOnStatus, dailyStopDue, timerEntryRow, normHHMM,
  REL_INV, REL_LABEL, deriveRelations, parseTags, parseEstimate, remindersOnDue, remindersOnClose,
  REPEATS, fmtWhen, relWhen, remLabel, parseWhen, reminderRow, setTaskReminder, reminderDone, reminderSnooze, reminderReopen,
  reminderEdit, reminderRemovedData, resolveReminder, remEff,
} from './lib/rows.mjs';

// Same public project URL + publishable key the web page ships with.
const SB_URL = 'https://owhyehxnkhyszcqxuueb.supabase.co';
const SB_KEY = 'sb_publishable_kaQW32w3WCOOp9X7jKUZ9w_959dKnKB';

const CONF_DIR = process.env.WORKTRACK_CONFIG_DIR || join(homedir(), '.config', 'worktrack');
const SESSION_FILE = join(CONF_DIR, 'session.json');

// File-backed auth storage. supabase-js writes the rotated refresh token back through setItem.
const fileStorage = {
  read() { try { return JSON.parse(readFileSync(SESSION_FILE, 'utf8')); } catch { return {}; } },
  write(obj) {
    mkdirSync(CONF_DIR, { recursive: true, mode: 0o700 });
    writeFileSync(SESSION_FILE, JSON.stringify(obj), { mode: 0o600 });
    chmodSync(SESSION_FILE, 0o600);
  },
  getItem(k) { return this.read()[k] ?? null; },
  setItem(k, v) { const o = this.read(); o[k] = v; this.write(o); },
  removeItem(k) { const o = this.read(); delete o[k]; this.write(o); },
};

const sb = createClient(SB_URL, SB_KEY, {
  auth: { storage: fileStorage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
});

const HELP = `wt — WorkTrack from the command line

  wt login                         sign in (prompts for email and hidden password)
  wt logout | wt whoami

  wt statuses                      statuses and projects from your settings
  wt list [--status S] [--project P] [--priority P] [--tag T] [--parent ID] [--due DAY|overdue] [--all] [--json]
                                   tasks (done ones hidden unless --all or --status; --parent: that task's subtasks)
  wt search <text> [--open] [--json]
                                   tasks whose id, title, description or url contains the text
  wt show <id> [--json]            one task with comments, time and relationships (--json adds activity)
  wt add <title> [--project P] [--status S] [--priority urgent|high|normal|low|none] [--parent ID]
         [FIELDS] [--json]         create a task; prints its id (--json: {"id","title"})
  wt edit <id> [--title T] [--parent ID|none] [--priority P] [--project P] [FIELDS]
                                   change fields (logged in the task's activity like the app)
  wt status <id> <status>          move a task (status name or id, e.g. "In Progress" or s2);
                                   then runs the app's status rules (e.g. moving to In Progress
                                   can start its timer); a closed status always stops it and
                                   marks the task's pending reminders done
  wt comment <id> <text>           add a comment
  wt comment edit <id> <n|cid> <text>
                                   change a comment (n = its number in "wt show", or the start of its id)
  wt comment delete <id> <n|cid> --yes
                                   delete a comment (without --yes it only shows which one)
  wt link <id> <other-id> [--blocks | --waiting-on]
                                   relate two tasks (default: related; --blocks: <id> blocks <other-id>;
                                   --waiting-on: <id> waits on <other-id>). Replaces an existing one
  wt unlink <id> <other-id>        remove the relationship between two tasks
  wt delete <id> --yes             delete a task, its subtasks, comments, time and activity
                                   (without --yes it only lists what would go)

  FIELDS: [--description TEXT | --description-file PATH] [--start-date DAY] [--due DAY] [--url URL]
          [--tags "a, b" ("" clears)] [--estimate HOURS (none clears)]
          DAY is YYYY-MM-DD, today, +N (days from today) or none
  wt log <id> <duration> [--date YYYY-MM-DD] [--start HH:MM] [--note TEXT]
  wt log <id> --from HH:MM --to HH:MM [--date YYYY-MM-DD] [--note TEXT]
                                   add a manual time entry (duration: 1h30m, 45m, 1.5h)
  wt log edit <id> <n|eid> --note TEXT
                                   change a time entry's note ("" clears it; n = its number in "wt show", or the start of its id)
  wt log delete <id> <n|eid> --yes
                                   delete a time entry (without --yes it only shows which one)
  wt remind [list] [--all] [--task ID] [--json]
                                   reminders: Overdue / Today / Tomorrow / Later (--all adds recent done ones)
  wt remind set <task> --at WHEN [--repeat R] [--note N] [--title T]
                                   the task's reminder (one per task: replaces the current one)
  wt remind add [<title>] --at WHEN [--task ID] [--repeat R] [--note N]
                                   a reminder, linked to a task or standalone
  wt remind done|reopen <ref>      done (a repeating one moves to its next time) / back to pending
  wt remind snooze <ref> <10m|1h|2h30m|tomorrow>
  wt remind edit <ref> [--title T] [--note N] [--at WHEN] [--repeat R] [--task ID|none]
  wt remind delete <ref> --yes     (without --yes it only shows which one)
                                   <ref> is a reminder id (start of it) or the id of the task it is on.
                                   WHEN: +30m +2h +1d | today|tomorrow [HH:MM] | HH:MM | YYYY-MM-DD HH:MM
                                         | due[-N][@HH:MM] (N days before the task's due date; follows it)
                                   R: none daily weekdays weekly monthly
                                   Needs the reminders table (reminders.sql in the repo root).
  wt timer [status]                the timer: task, running or paused, time this session; first applies the daily stop
  wt timer start <id>              start the timer on a task (stops the one on another task)
  wt timer pause | resume | stop   pause, resume or stop the timer (pause and stop log the time)
  wt timer stop-at HH:MM|off       daily stop for the running timer (off by default)
  wt time [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]
                                   time logged per task in a date range (default: today)

One timer runs at a time, as in the app. Starting it on another task stops the current one.
Time is logged when the timer is paused, stopped, or cut off by the daily stop (at the first
stop time after it started, even if you only run wt days later). Timer changes run the status
rules from the app's Settings > Automations (e.g. "the timer starts in To Do -> In Progress");
a move made by a rule sets off no other rule.

After writing from here, refresh the WorkTrack tab before editing the same task there:
an open tab keeps its old copy and can overwrite the row on its next save.`;

const die = (msg) => { console.error('wt: ' + msg); process.exit(1); };

async function session() {
  const { data, error } = await sb.auth.getSession();
  if (error) die(error.message);
  if (!data.session) die('not signed in — run `wt login`');
  return data.session;
}

async function fetchAll(table, build = (q) => q) {
  let out = [];
  for (let f = 0; ; f += 1000) {
    const { data, error } = await build(sb.from(table).select('*')).range(f, f + 999);
    if (error) die(`${table}: ${error.message}`);
    out = out.concat(data);
    if (data.length < 1000) return out;
  }
}

async function settings() {
  const [s] = await fetchAll('settings');
  return {
    hasRow: !!s,
    statuses: s?.statuses?.length ? s.statuses : DEFAULT_STATUSES,
    projects: s?.projects?.length ? s.projects : [],
    auto: s?.auto || {},
    timer: normTimer(s?.timer),
    rules: rulesOf(s?.auto),
  };
}

const NO_ROW = 'no settings row yet — open WorkTrack in the browser once, then retry';

// The only write path for the timer: just the `timer` column, never the whole settings row.
async function writeTimer(uid, st, timer) {
  if (!st.hasRow) die(NO_ROW);
  const { error } = await sb.from('settings').update({ timer }).eq('user_id', uid);
  if (error) die(`settings: ${error.message}`);
}

async function moveStatus(uid, taskId, from, to, now) {
  const { error } = await sb.from('tasks').update({ status: to, updated_at: new Date(now).toISOString() }).eq('user_id', uid).eq('id', taskId);
  if (error) die(error.message);
  await insert('activity', [activityRow(uid, taskId, 'status', { from, to }, now)]);
}

// Rule 4 side effects: the time entry and its 'time' activity for a closed segment.
async function recordEntries(uid, entries, now) {
  if (!entries.length) return;
  await insert('time_entries', entries.map((e) => timerEntryRow(uid, e.taskId, e.start, e.end)));
  await insert('activity', entries.map((e) => activityRow(uid, e.taskId, 'time', { mins: (e.end - e.start) / 60000 }, e.end)));
}

const statusName = (statuses, id) => statuses.find((x) => x.id === id)?.name || id;

const hm = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const taskOrNull = async (id) => { const { data, error } = await sb.from('tasks').select('*').eq('id', id).maybeSingle(); if (error) die(error.message); return data; };

// Settings still in the per-task shape an older app version wrote: the app upgrades them on load.
function needSingle(st) {
  if (st.timer.multi) die('this account still has per-task timers from an older WorkTrack; open WorkTrack in the browser once (it upgrades them), then retry');
}

// Close the running segment at `end` and save its entry; stop=true also clears the task. Caller writes the timer.
async function closeNow(uid, timer, end, stop) {
  const r = closeSegment(timer, end, stop);
  await recordEntries(uid, r.entry ? [r.entry] : [], end);
  return r;
}

// A timer event's status rule (app: runRule): move the task; the move sets off no other rule.
async function applyRule(uid, st, ev, t, now) {
  const r = statusRule(st.rules, st.statuses, ev, t);
  if (!r) return;
  await moveStatus(uid, t.id, t.status, r.to, now);
  console.log(`${t.id} → ${statusName(st.statuses, r.to)} (rule)`);
  t.status = r.to;
}

// Daily stop (app: applyStop): end a running timer at the first stop time after it started.
// Returns the settings with the current timer.
async function applyDailyStop(uid, now = Date.now()) {
  const st = await settings();
  needSingle(st);
  if (!st.timer.taskId) return st;
  const t = await taskOrNull(st.timer.taskId);
  if (!t) {
    await writeTimer(uid, st, storedTimer(NO_TIMER));
    console.log('Dropped the timer of a deleted task.');
    return { ...st, timer: { ...NO_TIMER } };
  }
  const cut = dailyStopDue(st.timer, st.auto, now);
  if (cut === null) return st;
  const r = await closeNow(uid, st.timer, cut, true);
  await writeTimer(uid, st, storedTimer(r.timer));
  console.log(`Daily stop: ${t.id} ${t.title} — timer ended at ${hm(cut)}, ${fmtDur(r.sessionMs)} this session`);
  await applyRule(uid, st, 'daily', t, cut);
  return { ...st, timer: r.timer };
}

// start | pause | resume | stop on task t (app: startTimer/pauseTimer/resumeTimer/stopTimer).
// quiet: the action came from a status rule, so no further rules run.
async function timerAction(uid, st, act, t, now, quiet = false) {
  let timer = st.timer;
  const write = async (x) => { await writeTimer(uid, st, storedTimer(x)); timer = x; };
  if (act === 'start' || act === 'resume') {
    if (timer.taskId && timer.taskId !== t.id) {
      const other = await taskOrNull(timer.taskId);
      const r = await closeNow(uid, timer, now, true);
      await write(r.timer);
      console.log(`Stopped the timer on ${other ? other.id : 'a deleted task'} — ${fmtDur(r.sessionMs)} this session`);
      if (other) await applyRule(uid, st, 'switch', other, now); // runs even for a rule-driven start
    }
    if (timer.taskId === t.id && timer.running) return console.log(`${t.id} is already running`);
    const resumed = timer.taskId === t.id;
    await write(resumed ? { ...timer, running: true, segStart: now } : { taskId: t.id, running: true, segStart: now, session: 0 });
    console.log(`Timer ${resumed ? 'resumed' : 'started'} on ${t.id}`);
    if (!quiet) await applyRule(uid, st, 'start', t, now);
    return;
  }
  if (act === 'pause') {
    if (timer.taskId !== t.id || !timer.running) return console.log(`${t.id} has no running timer`);
    const start = timer.segStart, r = await closeNow(uid, timer, now, false);
    await write(r.timer);
    console.log(`Paused ${t.id} — ${fmtDur(now - start)}${r.entry ? ' logged' : ' (under 1s, not logged)'}`);
    if (!quiet) await applyRule(uid, st, 'pause', t, now);
    return;
  }
  if (act === 'stop') {
    if (timer.taskId !== t.id) return console.log(`${t.id} has no timer`);
    const r = await closeNow(uid, timer, now, true);
    await write(r.timer);
    console.log(`Stopped ${t.id} — ${fmtDur(r.sessionMs)} this session`);
    if (!quiet) await applyRule(uid, st, 'stop', t, now);
  }
}

async function getTask(id) {
  const { data, error } = await sb.from('tasks').select('*').eq('id', id).maybeSingle();
  if (error) die(error.message);
  if (!data) die(`no task ${id}`);
  return data;
}

// Relationships of the given tasks, from every task's link events (the partner holds half of each pair).
async function relationsOf(ids) {
  const [acts, tasks] = await Promise.all([
    fetchAll('activity', (q) => q.in('type', ['linked', 'unlinked'])),
    fetchAll('tasks'),
  ]);
  const all = deriveRelations(acts, tasks.map((x) => x.id));
  return new Map(ids.map((x) => [x, all.get(x) || []]));
}

async function insert(table, rows) {
  const { error } = await sb.from(table).insert(rows);
  if (error) die(`${table}: ${error.message}`);
}

async function touch(uid, id, now) {
  const { error } = await sb.from('tasks').update({ updated_at: new Date(now).toISOString() }).eq('user_id', uid).eq('id', id);
  if (error) die(error.message);
}

function prompt(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(s); };
    }
    rl.question(question, (ans) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(ans); });
  });
}

const pad = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s).padEnd(n));

const byNum = (a, b) => parseInt(a.id.replace(/\D/g, ''), 10) - parseInt(b.id.replace(/\D/g, ''), 10);

function printTasks(tasks, statuses) {
  const byId = Object.fromEntries(statuses.map((s) => [s.id, s]));
  if (!tasks.length) return console.log('No tasks.');
  for (const t of tasks) {
    console.log(`${pad(t.id, 8)} ${pad(byId[t.status]?.name || t.status, 12)} ${pad(t.priority, 7)} ${pad(t.project || '', 18)} ${t.parent_id ? '↳ ' : ''}${t.title}${t.due_date ? `  (due ${t.due_date})` : ''}`);
  }
}

// --description / --description-file / --start-date / --due / --url -> column values (undefined = not given)
function fieldOpts(o) {
  const day = (v) => { try { return parseDay(v); } catch (e) { return die(e.message); } };
  if (o.description !== undefined && o['description-file']) die('give --description or --description-file, not both');
  return {
    description: o['description-file'] ? readFileSync(o['description-file'], 'utf8').replace(/\s+$/, '') : o.description,
    start_date: o['start-date'] === undefined ? undefined : day(o['start-date']),
    due_date: o.due === undefined ? undefined : day(o.due),
    url: o.url,
    tags: o.tags === undefined ? undefined : parseTags(o.tags),
    estimate: o.estimate === undefined ? undefined : (() => { try { return parseEstimate(o.estimate); } catch (e) { return die(e.message); } })(),
  };
}

// ---- wt remind (app: the reminders block of index.html) ----
const REM_MISSING = 'the reminders table is missing — run reminders.sql (repo root) in Supabase → SQL Editor, then retry';
// All reminder rows (optionally narrowed). Unlike pendingReminders, a missing table is an error here.
async function remRows(build = (q) => q) {
  let out = [];
  for (let f = 0; ; f += 1000) {
    const { data, error } = await build(sb.from('reminders').select('*')).range(f, f + 999);
    if (error) die(/relation|schema cache|does not exist|Could not find/i.test(error.message) || ['42P01', 'PGRST205'].includes(error.code) ? REM_MISSING : `reminders: ${error.message}`);
    out = out.concat(data);
    if (data.length < 1000) return out;
  }
}
async function remDelete(uid, ids) {
  if (!ids.length) return;
  const { error } = await sb.from('reminders').delete().eq('user_id', uid).in('id', ids);
  if (error) die(`reminders: ${error.message}`);
}
// The task's 'field' activity for a reminder change, and its updated_at (the app's log() does both).
async function remLog(uid, taskId, data, now) {
  if (!taskId || !data) return;
  await insert('activity', [activityRow(uid, taskId, 'field', data, now)]);
  await touch(uid, taskId, now);
}
const id8 = (r) => r.id.slice(0, 8);
const remTitleOf = (r, titles) => r.title || titles[r.task_id] || 'Reminder';
async function taskTitles(rows) {
  const ids = [...new Set(rows.map((r) => r.task_id).filter(Boolean))];
  return ids.length ? Object.fromEntries((await fetchAll('tasks', (q) => q.in('id', ids))).map((t) => [t.id, t.title])) : {};
}

async function remindSet(uid, o, words, taskId, now) {
  const title = String(o.title ?? words.join(' ')).trim();
  if (!o.at) die('give --at WHEN (e.g. --at tomorrow, --at +2h, --at "2026-03-01 14:30", --at due-1)');
  if (!title && !taskId) die('Type what to be reminded about, or pick a task');
  const repeat = o.repeat || 'none';
  if (!REPEATS.includes(repeat)) die(`--repeat must be one of ${REPEATS.join(', ')}`);
  const task = taskId ? await getTask(taskId) : null;
  if (/^due/i.test(o.at.trim()) && !task) die('"due" needs a task (--task ID)');
  let w; try { w = parseWhen(o.at, now, task); } catch (e) { return die(`${e.message}${/due date/.test(e.message) ? ` (${taskId})` : ''}`); }
  const f = { ...w, title, note: String(o.note || '').trim(), repeat };
  const late = w.at <= now ? ' (that time has passed, so it shows now)' : '';
  if (!task) {
    const row = reminderRow(uid, f, now);
    await insert('reminders', [row]);
    return console.log(`Reminder ${id8(row)} set · ${fmtWhen(w.at, now)}${late}`);
  }
  const plan = setTaskReminder(uid, task.id, await remRows((q) => q.eq('task_id', task.id).eq('status', 'pending')), f, now);
  if (plan.insert) await insert('reminders', [plan.insert]);
  if (plan.update) await patchReminders(uid, [plan.update]);
  await remDelete(uid, plan.del);
  await remLog(uid, task.id, plan.activity, now);
  console.log(`Reminder ${plan.update ? 'changed' : 'set'} on ${task.id} · ${fmtWhen(w.at, now)}${late}`);
  if (plan.del.length) console.log(`  removed ${plan.del.length} other pending reminder(s) on ${task.id}: a task has one`);
}

async function remindList(o, now) {
  let rows = await remRows(o.task ? (q) => q.eq('task_id', o.task) : undefined);
  if (o.json) return console.log(JSON.stringify(rows, null, 2));
  const titles = await taskTitles(rows), t0 = new Date(now).setHours(0, 0, 0, 0), DAY = 864e5;
  const pend = rows.filter((r) => r.status === 'pending').sort((a, b) => remEff(a) - remEff(b));
  const used = new Set();
  const groups = [['Overdue', (r) => remEff(r) <= now], ['Today', (r) => remEff(r) < t0 + DAY], ['Tomorrow', (r) => remEff(r) < t0 + 2 * DAY], ['Later', () => true]]
    .map(([n, fn]) => [n, pend.filter((r) => !used.has(r.id) && fn(r) && used.add(r.id))]).filter(([, g]) => g.length);
  const line = (r, when) => console.log(`  ${id8(r)}  ${when.padEnd(44)} ${pad(r.task_id || '', 8)} ${remTitleOf(r, titles)}${r.note ? ` — ${r.note}` : ''}`);
  if (!pend.length && !o.all) return console.log('No pending reminders.');
  for (const [n, g] of groups) { console.log(n); g.forEach((r) => line(r, `${remLabel(r, now)} (${relWhen(remEff(r), now)})`)); }
  if (o.all) {
    const done = rows.filter((r) => r.status === 'done').sort((a, b) => (b.done_at || '').localeCompare(a.done_at || '')).slice(0, 30);
    if (done.length) { console.log('Done'); done.forEach((r) => line(r, `Done ${fmtWhen(Date.parse(r.done_at || r.remind_at), now)}`)); }
  }
}

async function remind([sub = 'list', ...rest], o) {
  const s = await session(), uid = s.user.id, now = Date.now();
  if (sub === 'list') return remindList(o, now);
  if (sub === 'set') return remindSet(uid, o, [], rest[0] || die('usage: wt remind set <task> --at WHEN [--repeat R] [--note N]'), now);
  if (sub === 'add') return remindSet(uid, o, rest, o.task, now);
  if (!['done', 'reopen', 'snooze', 'edit', 'delete'].includes(sub)) die('usage: wt remind [list] | set | add | done | reopen | snooze | edit | delete  (wt help)');
  const ref = rest[0] || die(`usage: wt remind ${sub} <id|task-id>${{ snooze: ' <10m|1h|tomorrow>', delete: ' --yes' }[sub] || ''}`);
  const rows = await remRows();
  let r; try { r = resolveReminder(rows, ref); } catch (e) { return die(e.message); }
  const what = `${id8(r)}${r.task_id ? ` on ${r.task_id}` : ''}`;
  if (sub === 'done') {
    if (r.status === 'done') return console.log(`${what} is already done`);
    const x = reminderDone(r, now);
    await patchReminders(uid, [{ id: r.id, patch: x.patch }]);
    await remLog(uid, r.task_id, x.activity, now);
    return console.log(x.activity ? `Done ${what}` : `Done ${what} · next one ${fmtWhen(Date.parse(x.patch.remind_at), now)}`);
  }
  if (sub === 'snooze') {
    let patch; try { patch = reminderSnooze(rest[1] || die('usage: wt remind snooze <id|task-id> <10m|1h|tomorrow>'), now); } catch (e) { return die(e.message); }
    await patchReminders(uid, [{ id: r.id, patch }]);
    return console.log(`Snoozed ${what} until ${fmtWhen(Date.parse(patch.snooze_until), now)}`);
  }
  if (sub === 'reopen') {
    if (r.status === 'pending') return console.log(`${what} is already pending`);
    const x = reminderReopen(r, rows, now);
    await patchReminders(uid, [{ id: r.id, patch: x.patch }]);
    await remDelete(uid, x.del);
    console.log(`Reopened ${what} · ${fmtWhen(x.patch.snooze_until ? Date.parse(x.patch.snooze_until) : Date.parse(r.remind_at), now)}`);
    return x.del.length && console.log(`  removed ${x.del.length} other pending reminder(s) on ${r.task_id}: a task has one`);
  }
  if (sub === 'edit') {
    const ch = {};
    if (o.title !== undefined) ch.title = o.title;
    if (o.note !== undefined) ch.note = o.note;
    if (o.repeat !== undefined) { if (!REPEATS.includes(o.repeat)) die(`--repeat must be one of ${REPEATS.join(', ')}`); ch.repeat = o.repeat; }
    if (o.at !== undefined) {
      let w; try { w = parseWhen(o.at, now); } catch (e) { return die(e.message.includes('no due date') ? 'edit cannot anchor to a due date; use wt remind set <task> --at due' : e.message); }
      ch.at = w.at;
    }
    if (o.task !== undefined) { ch.taskId = o.task === 'none' ? null : (await getTask(o.task)).id; }
    if (!Object.keys(ch).length) die('nothing to change: give --title, --note, --at, --repeat or --task');
    let x; try { x = reminderEdit(r, ch, rows, now); } catch (e) { return die(e.message); }
    await patchReminders(uid, [{ id: r.id, patch: x.patch }]);
    await remDelete(uid, x.del);
    console.log(`Updated ${what}`);
    return x.del.length && console.log(`  removed ${x.del.length} other pending reminder(s) on ${x.patch.task_id}: a task has one`);
  }
  // delete
  const titles = await taskTitles([r]);
  console.log(`${what}  ${fmtWhen(Date.parse(r.remind_at), now)}  ${remTitleOf(r, titles)}`);
  if (!o.yes) return console.log('Not deleted — run again with --yes to delete it.');
  await remDelete(uid, [r.id]);
  await remLog(uid, r.task_id, reminderRemovedData(r, now), now);
  console.log(`Deleted ${what}`);
}

// Pending reminders of a task. An account without the reminders table (the app runs without it too) has none.
async function pendingReminders(uid, taskId) {
  const { data, error } = await sb.from('reminders').select('*').eq('user_id', uid).eq('task_id', taskId).eq('status', 'pending');
  return error ? [] : data;
}
async function patchReminders(uid, list) {
  for (const { id, patch } of list) {
    const { error } = await sb.from('reminders').update(patch).eq('user_id', uid).eq('id', id);
    if (error) die(`reminders: ${error.message}`);
  }
}

// Read-modify-write of settings.auto: only stopOn/stopAt change; every other key (rules, views, on, from, to…) is kept.
async function timerStopAt(uid, rest) {
  const when = (rest[0] || '').toLowerCase();
  if (!when) die('usage: wt timer stop-at HH:MM|off');
  const hhmm = when === 'off' ? null : (normHHMM(when) || die(`bad time "${rest[0]}" (use HH:MM or off)`));
  const st = await settings(); // fresh read
  if (!st.hasRow) die(NO_ROW);
  const auto = { ...st.auto };
  if (hhmm) { auto.stopOn = true; auto.stopAt = hhmm; } else auto.stopOn = false;
  const { error } = await sb.from('settings').update({ auto }).eq('user_id', uid);
  if (error) die(`settings: ${error.message}`);
  const daily = st.rules.find((r) => r.on && r.when === 'daily' && st.statuses.some((x) => x.id === r.to));
  console.log(auto.stopOn
    ? `Daily stop at ${auto.stopAt}${daily ? `, then move the task to ${statusName(st.statuses, daily.to)} (rule)` : ''}.`
    : `Daily stop is off (stop time ${normHHMM(auto.stopAt || '') || '19:00'} kept).`);
}

// wt comment edit|delete <id> <n|cid> ...  (app: saveComment / delComment)
async function commentChange(action, [id, ref, ...words], o) {
  const usage = action === 'edit' ? 'usage: wt comment edit <id> <n|cid> <text>' : 'usage: wt comment delete <id> <n|cid> --yes';
  if (!id || !ref) die(usage);
  const s = await session();
  await getTask(id);
  const comments = await fetchAll('comments', (q) => q.eq('task_id', id));
  let c; try { c = resolveComment(comments, ref); } catch (e) { return die(e.message); }
  const now = Date.now();
  if (action === 'edit') {
    let e; try { e = commentEdit(c, words.join(' '), now); } catch (err) { return die(err.message); }
    if (!e) return console.log(`${id}: comment unchanged`);
    const { error } = await sb.from('comments').update(e.patch).eq('user_id', s.user.id).eq('id', c.id);
    if (error) die(`comments: ${error.message}`);
    await insert('activity', [activityRow(s.user.id, id, 'comment_edit', e.activity, now)]);
    await touch(s.user.id, id, now);
    return console.log(`Comment edited on ${id}`);
  }
  console.log(`${id} comment ${c.id.slice(0, 8)}: ${c.text}`);
  if (!o.yes) return console.log('Not deleted — run again with --yes to delete it.');
  const { error } = await sb.from('comments').delete().eq('user_id', s.user.id).eq('id', c.id);
  if (error) die(`comments: ${error.message}`);
  await insert('activity', [activityRow(s.user.id, id, 'comment_delete', commentDeleteData(c), now)]);
  await touch(s.user.id, id, now);
  console.log(`Comment deleted from ${id}`);
}

// wt log edit|delete <id> <n|eid> ...  (app: setEntryNote / delEntry)
async function entryChange(action, [id, ref], o) {
  const usage = action === 'edit' ? 'usage: wt log edit <id> <n|eid> --note TEXT' : 'usage: wt log delete <id> <n|eid> --yes';
  if (!id || !ref) die(usage);
  if (action === 'edit' && o.note === undefined) die(usage);
  const s = await session();
  await getTask(id);
  const entries = await fetchAll('time_entries', (q) => q.eq('task_id', id));
  let e; try { e = resolveEntry(entries, ref); } catch (err) { return die(err.message); }
  const when = new Date(e.started_at);
  const desc = `${id} entry ${e.id.slice(0, 8)}: ${when.toLocaleDateString('en-CA')} ${when.toTimeString().slice(0, 5)}  ${fmtDur(Date.parse(e.ended_at) - when)}${e.note ? '  ' + e.note : ''}`;
  if (action === 'edit') {
    if (o.note === (e.note || '')) return console.log(`${id}: note unchanged`);
    // Like the app's setEntryNote: only the note changes; no activity row, task untouched.
    const { error } = await sb.from('time_entries').update({ note: o.note }).eq('user_id', s.user.id).eq('id', e.id);
    if (error) die(`time_entries: ${error.message}`);
    return console.log(`Note ${o.note ? 'changed' : 'cleared'} on ${id} entry ${e.id.slice(0, 8)}`);
  }
  console.log(desc);
  if (!o.yes) return console.log('Not deleted — run again with --yes to delete it.');
  const now = Date.now();
  const { error } = await sb.from('time_entries').delete().eq('user_id', s.user.id).eq('id', e.id);
  if (error) die(`time_entries: ${error.message}`);
  await insert('activity', [activityRow(s.user.id, id, 'field', entryDeleteData(e, now), now)]);
  await touch(s.user.id, id, now);
  console.log(`Time entry deleted from ${id}`);
}

const cmds = {
  help() { console.log(HELP); },

  async login() {
    if (!process.stdin.isTTY) die('login needs an interactive terminal');
    const email = (await prompt('Email: ')).trim();
    const password = await prompt('Password: ', true);
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) die(error.message);
    console.log(`Signed in as ${data.user.email}. Session saved to ${SESSION_FILE}`);
  },

  async logout() {
    await sb.auth.signOut().catch(() => {});
    if (existsSync(SESSION_FILE)) rmSync(SESSION_FILE);
    console.log('Signed out.');
  },

  async whoami() {
    const s = await session();
    console.log(`${s.user.email} (${s.user.id})`);
  },

  async statuses() {
    await session();
    const { statuses, projects } = await settings();
    console.log('Statuses:');
    statuses.forEach((s) => console.log(`  ${pad(s.id, 6)} ${s.name}${s.done ? '  (done)' : ''}`));
    console.log('Projects:');
    projects.forEach((p) => console.log('  ' + p));
  },

  async list(_, o) {
    await session();
    const { statuses } = await settings();
    let tasks = await fetchAll('tasks');
    const byId = Object.fromEntries(statuses.map((s) => [s.id, s]));
    if (o.status) {
      const s = resolveStatus(statuses, o.status) || die(`unknown status "${o.status}"`);
      tasks = tasks.filter((t) => t.status === s.id);
    } else if (!o.all) tasks = tasks.filter((t) => !byId[t.status]?.done);
    if (o.project) tasks = tasks.filter((t) => (t.project || '').toLowerCase() === o.project.toLowerCase());
    if (o.priority) {
      if (!PRIORITIES.includes(o.priority)) die(`priority must be one of ${PRIORITIES.join(', ')}`);
      tasks = tasks.filter((t) => t.priority === o.priority);
    }
    if (o.tag) tasks = tasks.filter((t) => (t.tags || []).some((g) => g.toLowerCase() === o.tag.toLowerCase()));
    if (o.parent) tasks = tasks.filter((t) => t.parent_id === o.parent);
    if (o.due === 'overdue') tasks = tasks.filter((t) => t.due_date && t.due_date < todayStr());
    else if (o.due !== undefined) {
      let d; try { d = parseDay(o.due); } catch (e) { die(e.message); }
      tasks = tasks.filter((t) => (t.due_date || null) === d);
    }
    tasks.sort(byNum);
    if (o.json) return console.log(JSON.stringify(tasks, null, 2));
    printTasks(tasks, statuses);
  },

  async search(words, o) {
    const q = words.join(' ').trim().toLowerCase();
    if (!q) die('usage: wt search <text>');
    await session();
    const { statuses } = await settings();
    const done = new Set(statuses.filter((s) => s.done).map((s) => s.id));
    const tasks = (await fetchAll('tasks'))
      .filter((t) => [t.id, t.title, t.description, t.url].some((v) => (v || '').toLowerCase().includes(q)))
      .filter((t) => !o.open || !done.has(t.status))
      .sort(byNum);
    if (o.json) return console.log(JSON.stringify(tasks, null, 2));
    printTasks(tasks, statuses);
  },

  async show([id], o) {
    if (!id) die('usage: wt show <id>');
    const sess = await session();
    const t = await getTask(id);
    const q = (tbl) => fetchAll(tbl, (b) => b.eq('task_id', id));
    const [comments, time, activity] = await Promise.all([q('comments'), q('time_entries'), q('activity')]);
    if (o.json) return console.log(JSON.stringify({ task: t, comments, time_entries: time, activity }, null, 2));
    const { statuses } = await settings();
    const total = time.reduce((s, e) => s + (Date.parse(e.ended_at) - Date.parse(e.started_at)), 0);
    console.log(`${t.id}  ${t.title}`);
    console.log(`  status ${statuses.find((s) => s.id === t.status)?.name || t.status} · priority ${t.priority} · project ${t.project || '-'}${t.parent_id ? ' · parent ' + t.parent_id : ''}`);
    if (t.due_date || t.start_date) console.log(`  start ${t.start_date || '-'} · due ${t.due_date || '-'}`);
    if (t.url) console.log(`  url ${t.url}`);
    if ((t.tags || []).length || Number(t.estimate)) console.log(`  tags ${(t.tags || []).join(', ') || '-'} · estimate ${Number(t.estimate) ? Number(t.estimate) + 'h' : '-'}`);
    const rem = (await pendingReminders(sess.user.id, id)).sort((a, b) => remEff(a) - remEff(b))[0];
    if (rem) console.log(`  reminder ${remLabel(rem, Date.now())}  [${rem.id.slice(0, 8)}]`);
    if (t.description) console.log('\n' + t.description.replace(/<[^>]+>/g, ''));
    console.log(`\nTime: ${fmtDur(total)} in ${time.length} entr${time.length === 1 ? 'y' : 'ies'}`);
    time.sort((a, b) => a.started_at.localeCompare(b.started_at)).forEach((e, i) => {
      const s = new Date(e.started_at);
      console.log(`  ${pad(`${i + 1}.`, 3)} ${s.toLocaleDateString('en-CA')} ${s.toTimeString().slice(0, 5)}  ${fmtDur(Date.parse(e.ended_at) - s)}${e.note ? '  ' + e.note : ''}  [${e.id.slice(0, 8)}]`);
    });
    const rels = ((await relationsOf([id])).get(id) || []);
    if (rels.length) {
      const all = await fetchAll('tasks', (b) => b.in('id', rels.map((r) => r.id)));
      const by = Object.fromEntries(all.map((x) => [x.id, x]));
      console.log('\nRelationships:');
      for (const k of ['blocked_by', 'blocks', 'link']) rels.filter((r) => r.rel === k).forEach((r) => {
        const x = by[r.id];
        console.log(`  ${pad(REL_LABEL[k], 11)} ${pad(r.id, 8)} ${x ? x.title : ''}${x ? `  [${statuses.find((v) => v.id === x.status)?.name || x.status}]` : ''}`);
      });
    }
    if (comments.length) {
      console.log('\nComments:');
      comments.sort((a, b) => a.created_at.localeCompare(b.created_at))
        .forEach((c, i) => {
          const d = new Date(c.created_at);
          console.log(`  ${pad(`${i + 1}.`, 3)} ${d.toLocaleDateString('en-CA')} ${d.toTimeString().slice(0, 5)}  ${c.text}${c.edited_at ? '  (edited)' : ''}  [${c.id.slice(0, 8)}]`);
        });
    }
  },

  async add(words, o) {
    const title = words.join(' ').trim();
    if (!title) die('usage: wt add <title>');
    const s = await session();
    const { statuses, projects } = await settings();
    const status = o.status ? (resolveStatus(statuses, o.status) || die(`unknown status "${o.status}"`)).id : statuses[0].id;
    const priority = o.priority || 'normal';
    if (!PRIORITIES.includes(priority)) die(`priority must be one of ${PRIORITIES.join(', ')}`);
    const f = fieldOpts(o);
    let project = o.project || projects[0] || '';
    let parent = null;
    if (o.parent) {
      parent = await getTask(o.parent);
      if (parent.parent_id) die(`${o.parent} is itself a subtask; WorkTrack nests one level`);
      project = o.project || parent.project;
    }
    const now = Date.now();
    const id = nextTaskId(await fetchAll('tasks'));
    await insert('tasks', [newTaskRow(s.user.id, id, {
      title, status, project, priority, parentId: o.parent || null,
      description: f.description ?? '', startDate: f.start_date ?? null, dueDate: f.due_date ?? null, url: f.url ?? '',
      tags: f.tags ?? [], estimate: f.estimate ?? 0,
    }, now)]);
    const acts = [activityRow(s.user.id, id, 'created', {}, now)];
    if (parent) acts.push(activityRow(s.user.id, parent.id, 'field', { field: 'Subtasks', from: '', to: `Added ${id} ${title}` }, now));
    await insert('activity', acts);
    if (o.json) return console.log(JSON.stringify({ id, title }));
    console.log(`Created ${id}: ${title}`);
  },

  async edit([id], o) {
    if (!id) die('usage: wt edit <id> [--title T] [--parent ID|none] [--priority P] [--project P] [FIELDS]');
    const s = await session();
    const t = await getTask(id);
    if (o.priority && !PRIORITIES.includes(o.priority)) die(`priority must be one of ${PRIORITIES.join(', ')}`);
    if (o.title !== undefined && !o.title.trim()) die('--title cannot be empty');
    const now = Date.now();
    const acts = [];
    const patch = {};
    // Re-parenting, as the app's setParent(): the subtask takes the parent's project; both parents log it.
    if (o.parent !== undefined) {
      const to = o.parent === 'none' ? null : o.parent;
      if (to !== (t.parent_id || null)) {
        const all = await fetchAll('tasks');
        if (to) {
          const p = all.find((x) => x.id === to) || die(`no task ${to}`);
          if (to === id) die('a task cannot be its own parent');
          if (p.parent_id) die(`${to} is itself a subtask; WorkTrack nests one level`);
          if (all.some((x) => x.parent_id === id)) die(`${id} has subtasks; WorkTrack nests one level`);
          if (p.project !== t.project) patch.project = p.project;
          acts.push(activityRow(s.user.id, to, 'field', { field: 'Subtasks', from: '', to: `Added ${id} ${t.title}` }, now));
        }
        if (t.parent_id) acts.push(activityRow(s.user.id, t.parent_id, 'field', { field: 'Subtasks', from: '', to: `Removed ${id}` }, now));
        patch.parent_id = to;
        acts.push(activityRow(s.user.id, id, 'field', { field: 'Parent task', from: t.parent_id || '', to: to || '' }, now));
      }
    }
    const { patch: fields, activity } = fieldChanges(t, { title: o.title, priority: o.priority, project: patch.project ?? o.project, ...fieldOpts(o) });
    Object.assign(patch, fields);
    activity.forEach((a) => acts.push(activityRow(s.user.id, id, 'field', a, now)));
    if (!Object.keys(patch).length) return console.log(`${id}: nothing to change`);
    patch.updated_at = new Date(now).toISOString();
    const { error } = await sb.from('tasks').update(patch).eq('user_id', s.user.id).eq('id', id);
    if (error) die(error.message);
    await insert('activity', acts);
    console.log(`${id} updated: ${Object.keys(patch).filter((k) => k !== 'updated_at').join(', ')}`);
    // As the app's setField: a new project goes to the subtasks too, and reminders tied to the due date move with it.
    if ('project' in fields) {
      const { data, error: e2 } = await sb.from('tasks').update({ project: fields.project }).eq('user_id', s.user.id).eq('parent_id', id).select('id');
      if (e2) die(e2.message);
      if (data.length) console.log(`  ${data.length} subtask(s) moved to ${fields.project} too`);
    }
    if ('due_date' in fields) {
      const moves = remindersOnDue(await pendingReminders(s.user.id, id), { id, due_date: fields.due_date }, now);
      await patchReminders(s.user.id, moves);
      if (moves.length) console.log(`  ${moves.length} reminder(s) ${fields.due_date ? 'moved with the due date' : 'no longer follow the due date'}`);
    }
  },

  async link([a, b], o) {
    if (!a || !b || a === b) die('usage: wt link <id> <other-id> [--blocks | --waiting-on]');
    if (o.blocks && o['waiting-on']) die('pick one of --blocks and --waiting-on');
    const rel = o.blocks ? 'blocks' : o['waiting-on'] ? 'blocked_by' : 'link';
    const s = await session();
    const [ta, tb] = await Promise.all([getTask(a), getTask(b)]);
    const cur = (await relationsOf([a, b])).get(a)?.find((r) => r.id === b);
    if (cur && cur.rel === rel) return console.log(`${a} is already ${REL_LABEL[rel].toLowerCase()} ${b}`);
    const now = Date.now();
    await insert('activity', [
      activityRow(s.user.id, a, 'linked', { rel, other: b, title: tb.title }, now),
      activityRow(s.user.id, b, 'linked', { rel: REL_INV[rel], other: a, title: ta.title }, now),
    ]);
    await Promise.all([touch(s.user.id, a, now), touch(s.user.id, b, now)]);
    console.log(`${a} ${rel === 'link' ? 'related to' : rel === 'blocks' ? 'blocks' : 'waiting on'} ${b}${cur ? ` (was ${REL_LABEL[cur.rel].toLowerCase()})` : ''}`);
  },

  async unlink([a, b]) {
    if (!a || !b || a === b) die('usage: wt unlink <id> <other-id>');
    const s = await session();
    const [ta, tb] = await Promise.all([getTask(a), getTask(b)]);
    if (!(await relationsOf([a, b])).get(a)?.some((r) => r.id === b)) return console.log(`${a} and ${b} have no relationship`);
    const now = Date.now();
    await insert('activity', [
      activityRow(s.user.id, a, 'unlinked', { other: b, title: tb.title }, now),
      activityRow(s.user.id, b, 'unlinked', { other: a, title: ta.title }, now),
    ]);
    await Promise.all([touch(s.user.id, a, now), touch(s.user.id, b, now)]);
    console.log(`Removed the relationship between ${a} and ${b}`);
  },

  async delete([id], o) {
    if (!id) die('usage: wt delete <id> --yes');
    const s = await session();
    const t = await getTask(id);
    const kids = (await fetchAll('tasks', (q) => q.eq('parent_id', id))).sort(byNum);
    const ids = [id, ...kids.map((k) => k.id)];
    const counts = await Promise.all(['comments', 'time_entries', 'activity'].map(async (tbl) => {
      const { count, error } = await sb.from(tbl).select('id', { count: 'exact', head: true }).in('task_id', ids);
      if (error) die(`${tbl}: ${error.message}`);
      return count;
    }));
    console.log(`${id} ${t.title}${kids.length ? `\n  + ${kids.length} subtask(s): ${kids.map((k) => k.id).join(', ')}` : ''}`);
    console.log(`  ${counts[0]} comment(s), ${counts[1]} time entr${counts[1] === 1 ? 'y' : 'ies'}, ${counts[2]} activity row(s)`);
    const rels = await relationsOf(ids);
    const partners = ids.flatMap((x) => (rels.get(x) || []).filter((r) => !ids.includes(r.id)).map((r) => [r.id, x]));
    if (partners.length) console.log(`  relationships with ${[...new Set(partners.map(([p]) => p))].join(', ')} (removed from those tasks)`);
    if (!o.yes) return console.log('Not deleted — run again with --yes to delete all of the above.');
    // Unlink partners first, so a new task that reuses a deleted id inherits nothing.
    const titleOf = Object.fromEntries([t, ...kids].map((x) => [x.id, x.title]));
    if (partners.length) await insert('activity', partners.map(([p, x]) => activityRow(s.user.id, p, 'unlinked', { other: x, title: titleOf[x] }, Date.now())));
    // Same order as the app's sync: activity, time, comments, then tasks (subtasks first).
    for (const tbl of ['activity', 'time_entries', 'comments']) {
      const { error } = await sb.from(tbl).delete().eq('user_id', s.user.id).in('task_id', ids);
      if (error) die(`${tbl}: ${error.message}`);
    }
    for (const x of [...ids.slice(1), id]) {
      const { error } = await sb.from('tasks').delete().eq('user_id', s.user.id).eq('id', x);
      if (error) die(`tasks: ${error.message}`);
    }
    if (t.parent_id) await insert('activity', [activityRow(s.user.id, t.parent_id, 'field', { field: 'Subtasks', from: '', to: `Deleted ${id} ${t.title}` }, Date.now())]);
    console.log(`Deleted ${ids.join(', ')}`);
  },

  async status([id, ...rest]) {
    const wanted = rest.join(' ');
    if (!id || !wanted) die('usage: wt status <id> <status>');
    const s = await session();
    const uid = s.user.id;
    const st = await applyDailyStop(uid);
    const { statuses, auto } = st;
    const to = resolveStatus(statuses, wanted) || die(`unknown status "${wanted}"`);
    const t = await getTask(id);
    if (t.status === to.id) return console.log(`${id} is already ${to.name}`);
    const now = Date.now();
    await moveStatus(uid, id, t.status, to.id, now);
    console.log(`${id} → ${to.name}`);
    if (to.done) {
      const cleared = remindersOnClose(await pendingReminders(uid, id), id, now);
      await patchReminders(uid, cleared);
      if (cleared.length) console.log(`  ${cleared.length} reminder(s) on ${id} cleared`);
    }
    // App: timerOnStatus. A closed status stops the timer; otherwise the first "task moves to" rule runs (quietly).
    const act = timerActionOnStatus(st.rules, statuses, st.timer, id, to.id);
    if (act) await timerAction(uid, st, act, { ...t, status: to.id }, now, true);
  },

  remind,

  async timer([sub = 'status', ...rest]) {
    const s = await session();
    const uid = s.user.id;
    if (sub === 'stop-at') return timerStopAt(uid, rest);
    const st = await applyDailyStop(uid);
    const now = Date.now(), tm = st.timer;
    if (sub === 'status') {
      if (!tm.taskId) return console.log('No timer.');
      const t = await taskOrNull(tm.taskId);
      const ms = tm.session + (tm.running ? now - tm.segStart : 0);
      return console.log(`${pad(tm.taskId, 8)} ${pad(tm.running ? 'running' : 'paused', 8)} ${pad(fmtDur(ms), 9)} ${pad(t?.title || '', 40)} ${statusName(st.statuses, t?.status)}`);
    }
    if (sub === 'start') return timerAction(uid, st, 'start', await getTask(rest[0] || die('usage: wt timer start <id>')), now);
    if (['pause', 'resume', 'stop'].includes(sub)) {
      if (!tm.taskId) return console.log('No timer.');
      if (rest[0] && rest[0] !== tm.taskId) return console.log(`The timer is on ${tm.taskId}, not ${rest[0]}`);
      if (sub === 'resume' && tm.running) return console.log(`${tm.taskId} is already running`);
      return timerAction(uid, st, sub, await getTask(tm.taskId), now);
    }
    die('usage: wt timer [status] | start <id> | pause | resume | stop | stop-at HH:MM|off');
  },

  async comment([id, ...words], o) {
    if (id === 'edit' || id === 'delete') return commentChange(id, words, o);
    const text = words.join(' ').trim();
    if (!id || !text) die('usage: wt comment <id> <text>');
    const s = await session();
    await getTask(id);
    const now = Date.now();
    const c = commentRow(s.user.id, id, text, now);
    await insert('comments', [c]);
    await insert('activity', [activityRow(s.user.id, id, 'comment_add', { cid: c.id, text }, now)]);
    await touch(s.user.id, id, now);
    console.log(`Comment added to ${id}`);
  },

  async log([id, dur, ...more], o) {
    if (id === 'edit' || id === 'delete') return entryChange(id, [dur, ...more].filter((x) => x !== undefined), o);
    if (!id) die('usage: wt log <id> <duration> | wt log <id> --from HH:MM --to HH:MM');
    const date = o.date || todayStr();
    let start, end;
    if (o.from || o.to) {
      if (!o.from || !o.to) die('give both --from and --to');
      start = localMs(date, o.from); end = localMs(date, o.to);
    } else {
      if (!dur) die('give a duration (e.g. 1h30m) or --from/--to');
      const ms = parseDuration(dur);
      if (o.start) { start = localMs(date, o.start); end = start + ms; }
      else if (date === todayStr()) { end = Date.now(); start = end - ms; }
      else die('for a past --date, also give --start HH:MM');
    }
    const s = await session();
    await getTask(id);
    const now = Date.now();
    const e = timeEntryRow(s.user.id, id, start, end, o.note);
    await insert('time_entries', [e]);
    await insert('activity', [activityRow(s.user.id, id, 'time', { mins: (end - start) / 60000, manual: true }, now)]);
    await touch(s.user.id, id, now);
    console.log(`Logged ${fmtDur(end - start)} on ${id} (${new Date(start).toLocaleString()} – ${new Date(end).toTimeString().slice(0, 5)})`);
  },

  async time(_, o) {
    await session();
    const since = localMs(o.since || todayStr(), '00:00');
    const until = localMs(o.until || o.since || todayStr(), '00:00') + 864e5;
    const [entries, tasks] = await Promise.all([fetchAll('time_entries'), fetchAll('tasks')]);
    const titles = Object.fromEntries(tasks.map((t) => [t.id, t.title]));
    const per = {};
    for (const e of entries) {
      const a = Math.max(Date.parse(e.started_at), since), b = Math.min(Date.parse(e.ended_at), until);
      if (b > a) per[e.task_id] = (per[e.task_id] || 0) + (b - a);
    }
    const rows = Object.entries(per).sort((x, y) => y[1] - x[1]);
    if (o.json) return console.log(JSON.stringify(rows.map(([id, ms]) => ({ id, title: titles[id], minutes: Math.round(ms / 60000) })), null, 2));
    if (!rows.length) return console.log('No time logged in that range.');
    rows.forEach(([id, ms]) => console.log(`${pad(fmtDur(ms), 9)} ${pad(id, 8)} ${titles[id] || ''}`));
    console.log(`${pad(fmtDur(rows.reduce((s, r) => s + r[1], 0)), 9)} total`);
  },
};

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    json: { type: 'boolean' }, all: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    status: { type: 'string' }, project: { type: 'string' }, priority: { type: 'string' }, parent: { type: 'string' },
    date: { type: 'string' }, start: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' },
    note: { type: 'string' }, since: { type: 'string' }, until: { type: 'string' },
    title: { type: 'string' }, description: { type: 'string' }, 'description-file': { type: 'string' },
    'start-date': { type: 'string' }, due: { type: 'string' }, url: { type: 'string' },
    yes: { type: 'boolean' }, open: { type: 'boolean' },
    blocks: { type: 'boolean' }, 'waiting-on': { type: 'boolean' },
    tags: { type: 'string' }, tag: { type: 'string' }, estimate: { type: 'string' },
    at: { type: 'string' }, repeat: { type: 'string' }, task: { type: 'string' },
  },
});
const [cmd = 'help', ...args] = positionals;
const fn = o.help ? cmds.help : cmds[cmd];
if (!fn) die(`unknown command "${cmd}" — run \`wt help\``);
// Let piped stdout drain before exiting, or large output (list --json) is cut at 64 KB.
try { await fn(args, o); process.stdout.write('', () => process.exit(0)); } catch (e) { die(e.message); }
