// Row builders that mirror WorkTrack's own snapshot()/loadAll() shapes
// (https://ebinxavierjose.github.io/worktrack/, inline script). Keep them in sync with the app.
import { randomUUID } from 'node:crypto';

export const DEFAULT_STATUSES = [
  { id: 's1', name: 'To Do', done: false },
  { id: 's2', name: 'In Progress', done: false },
  { id: 's3', name: 'In Review', done: false },
  { id: 's4', name: 'Blocked', done: false },
  { id: 's5', name: 'Done', done: true },
];
export const PRIORITIES = ['urgent', 'high', 'normal', 'low', 'none'];

const iso = (ms) => new Date(ms).toISOString();
export const idNum = (id) => parseInt(String(id).replace(/\D/g, ''), 10) || 0;

// App: nextId=()=>'CU-'+(Math.max(100,...S.tasks.map(t=>idNum(t.id)))+1)
export function nextTaskId(tasks) {
  return 'CU-' + (Math.max(100, ...tasks.map((t) => idNum(t.id))) + 1);
}

export function resolveStatus(statuses, wanted) {
  const w = String(wanted).trim().toLowerCase();
  return statuses.find((s) => s.id.toLowerCase() === w) || statuses.find((s) => s.name.toLowerCase() === w) || null;
}

export function newTaskRow(userId, id, {
  title, status, project, priority = 'normal', parentId = null, description = '', startDate = null, dueDate = null, url = '',
  tags = [], estimate = 0,
}, now) {
  return {
    user_id: userId, id, parent_id: parentId, title, description, status, priority,
    project, tags, url, start_date: startDate, due_date: dueDate, estimate,
    created_at: iso(now), updated_at: iso(now),
  };
}

// "YYYY-MM-DD", "today", "+7" (days from today) or "none" -> "YYYY-MM-DD" | null
export function parseDay(s, now = Date.now()) {
  const v = String(s).trim().toLowerCase();
  if (v === 'none' || v === '') return null;
  if (v === 'today') return todayStr(now);
  const rel = v.match(/^\+(\d+)$/);
  if (rel) { const d = new Date(now); d.setDate(d.getDate() + Number(rel[1])); return todayStr(d.getTime()); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new Error(`Bad date "${s}" (use YYYY-MM-DD, today, +N or none)`);
  return v;
}

// Column -> the label and value format the app's setField() logs as a 'field' activity.
const FIELD_LABEL = { title: 'Title', description: 'Description', priority: 'Priority', project: 'Project', tags: 'Tags', url: 'URL', start_date: 'Start date', due_date: 'Due date', estimate: 'Estimate' };
const fmtField = (col, v) => {
  if (col === 'tags') return (v || []).join(', ');
  if (col === 'estimate') return Number(v) ? `${Number(v)}h` : '';
  if (v == null) return '';
  if (col === 'priority') return v[0].toUpperCase() + v.slice(1);
  if (col === 'description') return v.length > 60 ? v.slice(0, 59) + '…' : v;
  return String(v);
};

const sameField = (col, a, b) => col === 'tags' ? JSON.stringify(a || []) === JSON.stringify(b || [])
  : col === 'estimate' ? (Number(a) || 0) === (Number(b) || 0)
  : (a ?? null) === (b ?? null) || (a ?? '') === (b ?? '');

// App: setField('tags') -- "a, b ,c" -> ['a','b','c'] (blank items dropped; "" clears)
export const parseTags = (s) => String(s).split(',').map((x) => x.trim()).filter(Boolean);

// Estimate in hours: "3", "1.5", "" or "none" (= no estimate -> 0). The app takes parseFloat(v)||0; here junk is an error.
export function parseEstimate(s) {
  const v = String(s).trim().toLowerCase();
  if (v === '' || v === 'none') return 0;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Bad estimate "${s}" (hours, e.g. 3 or 1.5; none clears it)`);
  return n;
}

// Diff wanted column values against a task row: the update patch plus one activity entry per changed column.
export function fieldChanges(task, wanted) {
  const patch = {}, activity = [];
  for (const [col, v] of Object.entries(wanted)) {
    if (v === undefined || !(col in FIELD_LABEL)) continue;
    if (sameField(col, task[col], v)) continue;
    patch[col] = v;
    activity.push({ field: FIELD_LABEL[col], from: fmtField(col, task[col]), to: fmtField(col, v) });
  }
  return { patch, activity };
}

// App: log(t,e){e.id=uuid();e.at=now();...}; stored as {id,user_id,task_id,at,type,data}
export function activityRow(userId, taskId, type, data, now) {
  return { id: randomUUID(), user_id: userId, task_id: taskId, at: iso(now), type, data };
}

export function commentRow(userId, taskId, text, now) {
  return { id: randomUUID(), user_id: userId, task_id: taskId, text, created_at: iso(now), edited_at: null };
}

// Which row a user means: a 1-based number as `wt show` lists them (sorted by `key`), or the start of its id.
// Returns the row, or throws when nothing or more than one row matches.
function resolveRow(rows, ref, key, what) {
  const sorted = [...rows].sort((a, b) => a[key].localeCompare(b[key]));
  const r = String(ref ?? '').trim().toLowerCase();
  if (!r) throw new Error(`give the ${what} number or id`);
  if (/^\d+$/.test(r) && Number(r) >= 1 && Number(r) <= sorted.length) return sorted[Number(r) - 1];
  const hits = sorted.filter((c) => c.id.toLowerCase().startsWith(r));
  if (hits.length === 1) return hits[0];
  throw new Error(hits.length ? `"${ref}" matches ${hits.length} ${what}s; use more of the id` : `no ${what} "${ref}" (use its number or id from \`wt show\`)`);
}
export const resolveComment = (comments, ref) => resolveRow(comments, ref, 'created_at', 'comment');
export const resolveEntry = (entries, ref) => resolveRow(entries, ref, 'started_at', 'time entry');

// App: saveComment. Same text (after trim) changes nothing; otherwise the row patch plus the 'comment_edit' activity data.
export function commentEdit(comment, text, now) {
  const v = String(text).trim();
  if (!v) throw new Error('a comment cannot be empty (use `wt comment delete` to remove it)');
  if (v === comment.text) return null;
  return { patch: { text: v, edited_at: iso(now) }, activity: { cid: comment.id, from: comment.text, text: v } };
}

// App: delComment. The 'comment_delete' activity data.
export const commentDeleteData = (comment) => ({ cid: comment.id, text: comment.text });

// App: delEntry's activity text: "<h m> on <d Mon>" (fmtDur + fmtDate, en-GB, year only when not the current one).
export function entryLabel(e, now = Date.now()) {
  const a = Date.parse(e.started_at), mins = Math.floor((Date.parse(e.ended_at) - a) / 60000);
  const dur = mins <= 0 ? '0m' : mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  const d = new Date(a);
  const date = d.toLocaleDateString('en-GB', d.getFullYear() === new Date(now).getFullYear()
    ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit' });
  return `${dur} on ${date}`;
}
// App: delEntry. The 'field' activity data for a deleted time entry.
export const entryDeleteData = (e, now) => ({ field: 'Time entry', from: entryLabel(e, now), to: 'deleted' });

// Manual entry, as in the app's "Add time" form: {start,end,note,manual:true} + activity {type:'time',mins,manual:true}
export function timeEntryRow(userId, taskId, startMs, endMs, note) {
  if (!(endMs > startMs)) throw new Error('End must be after start');
  return { id: randomUUID(), user_id: userId, task_id: taskId, started_at: iso(startMs), ended_at: iso(endMs), note: note || '', manual: true };
}

// "1h30m", "90m", "1.5h", "45" (minutes) -> ms
export function parseDuration(s) {
  const str = String(s).trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(str)) return Math.round(parseFloat(str) * 60000);
  const m = str.match(/^(?:(\d+(?:\.\d+)?)h)?\s*(?:(\d+)m)?$/);
  if (!m || (!m[1] && !m[2])) throw new Error(`Bad duration "${s}" (use e.g. 1h30m, 45m, 1.5h)`);
  return Math.round((parseFloat(m[1] || 0) * 60 + parseInt(m[2] || 0, 10)) * 60000);
}

export function fmtDur(ms) {
  const mins = Math.round(ms / 60000);
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

// Local date/time -> epoch ms. date "YYYY-MM-DD", time "HH:MM"
export function localMs(date, time) {
  const ms = new Date(`${date}T${time}`).getTime();
  if (Number.isNaN(ms)) throw new Error(`Bad date/time "${date} ${time}"`);
  return ms;
}
export const todayStr = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA');

// ---- One timer (app: S.timer = { taskId, running, segStart, session }) and status rules (app: S.auto.rules) ----

const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/;
export const normHHMM = (s) => { const m = String(s).trim().match(HHMM); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null; };

// Epoch ms of the first local HH:MM strictly after startMs (same day if start is before it, else the next day).
export function cutoffAfter(startMs, hhmm) {
  const t = normHHMM(hhmm);
  if (!t) throw new Error(`Bad time "${hhmm}" (use HH:MM)`);
  const [h, m] = t.split(':').map(Number);
  const d = new Date(startMs);
  let c = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0).getTime();
  if (c <= startMs) c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, h, m, 0, 0).getTime();
  return c;
}

export const NO_TIMER = Object.freeze({ taskId: null, running: false, segStart: null, session: 0 });

// Stored timer -> the single-timer shape. A timer on a task not in taskIds (when given) is dropped.
// `multi` is true for the per-task map an older app version wrote ({running:{id:ms}}, even empty); the app upgrades it on load.
export function normTimer(raw, taskIds) {
  const keep = taskIds ? new Set(taskIds) : null;
  if (raw && raw.running && typeof raw.running === 'object') return { ...NO_TIMER, multi: true };
  if (!raw || !raw.taskId || (keep && !keep.has(raw.taskId))) return { ...NO_TIMER };
  const running = raw.running === true && Number(raw.segStart) > 0;
  return { taskId: raw.taskId, running, segStart: running ? Number(raw.segStart) : null, session: Number(raw.session) || 0 };
}
export const storedTimer = ({ taskId, running, segStart, session }) => ({ taskId, running, segStart, session });

// Close the running segment at `end` (app: closeSeg). stop=true also clears the task (app: _stop).
// A segment under 1s leaves no entry.
export function closeSegment(timer, end, stop = false) {
  let entry = null, session = timer.session || 0;
  if (timer.running && timer.segStart) {
    if (end - timer.segStart >= 1000) entry = { taskId: timer.taskId, start: timer.segStart, end };
    session += Math.max(0, end - timer.segStart);
  }
  const next = stop ? { ...NO_TIMER } : { taskId: timer.taskId, running: false, segStart: null, session };
  return { timer: next, entry, sessionMs: session };
}

// Rule triggers. Timer triggers move the task to `to`; 'enter' (task moves to status `from`) runs timer action `to`.
export const RULE_EVENTS = ['start', 'pause', 'stop', 'switch', 'daily', 'enter'];
export const RULE_ACTIONS = ['start', 'pause', 'stop'];

// settings.auto -> rule list. Settings from before rules existed get the old "start in <from> -> <to>" rule.
export function rulesOf(auto) {
  const a = auto || {};
  if (Array.isArray(a.rules)) return a.rules;
  return a.from && a.to ? [{ id: 'r1', on: a.on !== false, when: 'start', from: a.from, to: a.to }] : [];
}

// App: runRule. First enabled rule for this timer event whose condition matches; null when none applies.
export function statusRule(rules, statuses, ev, task) {
  if (!task) return null;
  const has = (id) => statuses.some((s) => s.id === id);
  return rules.find((r) => r.on && r.when === ev && (!r.from || r.from === task.status) && has(r.to) && r.to !== task.status
    && !(ev === 'start' && statuses.find((s) => s.id === r.to).done)) || null;
}

// App: timerOnStatus. What a manual move to `statusId` does to the timer: 'stop' | 'pause' | 'start' | null.
export function timerActionOnStatus(rules, statuses, timer, taskId, statusId) {
  const mine = timer.taskId === taskId, s = statuses.find((x) => x.id === statusId);
  if (s && s.done) return mine ? 'stop' : null;
  const r = rules.find((x) => x.on && x.when === 'enter' && x.from === statusId);
  if (!r) return null;
  if (r.to === 'start' && !(mine && timer.running)) return 'start';
  if (r.to === 'pause' && mine && timer.running) return 'pause';
  if (r.to === 'stop' && mine) return 'stop';
  return null;
}

// Daily stop (off unless auto.stopOn): the cutoff the running timer has passed, or null.
export function dailyStopDue(timer, auto, now) {
  const a = auto || {};
  if (!a.stopOn || !timer.running || !timer.segStart) return null;
  const cut = cutoffAfter(timer.segStart, normHHMM(a.stopAt || '') || '19:00');
  return now >= cut ? cut : null;
}

// Time entry written by a timer segment (the app's closeSeg): manual:false, empty note.
export function timerEntryRow(userId, taskId, startMs, endMs) {
  return { id: randomUUID(), user_id: userId, task_id: taskId, started_at: iso(startMs), ended_at: iso(endMs), note: '', manual: false };
}

// ---- Relationships (app: relAll). Stored as activity rows on both tasks:
// 'linked' {rel, other, title} / 'unlinked' {other, title}; rel is link | blocks | blocked_by as seen from that task.
// One relationship per pair: the latest event for the pair wins. Ids not in taskIds are dropped.
export const REL_INV = { link: 'link', blocks: 'blocked_by', blocked_by: 'blocks' };
export const REL_LABEL = { link: 'Related', blocks: 'Blocking', blocked_by: 'Waiting on' };

export function deriveRelations(activity, taskIds) {
  const ids = new Set(taskIds), last = new Map(), out = new Map();
  for (const r of activity) {
    if (r.type !== 'linked' && r.type !== 'unlinked') continue;
    const me = r.task_id, other = r.data && r.data.other;
    if (!other || other === me) continue;
    const at = Date.parse(r.at), key = me < other ? `${me}|${other}` : `${other}|${me}`, p = last.get(key);
    if (p && p.at > at) continue;
    const rel = r.type === 'linked' ? (REL_INV[r.data.rel] ? r.data.rel : 'link') : null;
    last.set(key, { at, a: me, b: other, rel });
  }
  const add = (x, y, rel) => { if (!out.has(x)) out.set(x, []); out.get(x).push({ id: y, rel }); };
  for (const r of last.values()) if (r.rel && ids.has(r.a) && ids.has(r.b)) { add(r.a, r.b, r.rel); add(r.b, r.a, REL_INV[r.rel]); }
  return out;
}

// ---- Reminders tied to a task (app: remOnDue / remOnClose). Rows are the `reminders` table's.

// App: anchorAt. Epoch ms of `time` (HH:MM) on the due day, `days` days earlier.
export function anchorAt(dueDay, days, time) {
  const d = new Date(`${dueDay}T${time || '09:00'}`);
  d.setDate(d.getDate() - days);
  return d.getTime();
}

// The due date changed: pending reminders anchored to it follow it (snooze dropped); with no due date they stop following it.
// Returns [{ id, patch }].
export function remindersOnDue(reminders, task, now) {
  const out = [];
  for (const r of reminders) {
    if (r.task_id !== task.id || r.anchor !== 'due' || r.status !== 'pending') continue;
    if (!task.due_date) { out.push({ id: r.id, patch: { anchor: null } }); continue; }
    const at = anchorAt(task.due_date, r.anchor_days || 0, r.anchor_time);
    const patch = { remind_at: iso(at), snooze_until: null };
    if (r.fired_at && Date.parse(r.fired_at) >= at && at > now) patch.fired_at = null;
    out.push({ id: r.id, patch });
  }
  return out;
}

// The task moved to a done status by hand: its pending reminders are marked done.
export function remindersOnClose(reminders, taskId, now) {
  return reminders.filter((r) => r.task_id === taskId && r.status === 'pending')
    .map((r) => ({ id: r.id, patch: { status: 'done', done_at: iso(now) } }));
}

// ---- Reminders (app: the "reminders" block of index.html). Functions take rows as stored (snake_case) and return
// patches/rows to write; `now` is always passed in. Activity is logged only where the app logs it.
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
export const REPEATS = ['none', 'daily', 'weekdays', 'weekly', 'monthly'];
export const REPEAT_LABEL = { daily: 'Daily', weekdays: 'Weekdays', weekly: 'Weekly', monthly: 'Monthly' };
const sod = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const hm = (ts) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

// App: remEff -- when it shows up: the snooze time if snoozed, else its own time.
export const remEff = (r) => Date.parse(r.snooze_until || r.remind_at);

// App: fmtWhen. "Today 09:00", "Tomorrow 09:00", "Friday 09:00", "Mon 5 Jan 09:00", "5 Jan 2025 09:00".
export function fmtWhen(ts, now) {
  const d = new Date(ts), dd = Math.round((sod(ts) - sod(now)) / DAY), tm = hm(ts);
  if (dd === 0) return 'Today ' + tm;
  if (dd === 1) return 'Tomorrow ' + tm;
  if (dd === -1) return 'Yesterday ' + tm;
  if (dd > 1 && dd < 7) return d.toLocaleDateString('en-GB', { weekday: 'long' }) + ' ' + tm;
  return d.toLocaleDateString('en-GB', d.getFullYear() === new Date(now).getFullYear()
    ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + tm;
}

// App: relWhen. "in 5 min", "2 h ago", "now".
export function relWhen(ts, now) {
  const d = ts - now, a = Math.abs(d);
  if (a < MIN) return 'now';
  const s = a < HOUR ? Math.round(a / MIN) + ' min' : a < DAY ? Math.round(a / HOUR) + ' h' : Math.round(a / DAY) + ' d';
  return d > 0 ? 'in ' + s : s + ' ago';
}

// App: remLabel. "Today 09:00 · 1 day before due · ↻ Weekly · snoozed"
export function remLabel(r, now) {
  return fmtWhen(remEff(r), now)
    + (r.anchor === 'due' ? ` · ${r.anchor_days ? r.anchor_days + ' day before due' : 'on due date'}` : '')
    + (r.repeat && r.repeat !== 'none' ? ' · ↻ ' + REPEAT_LABEL[r.repeat] : '')
    + (r.snooze_until ? ' · snoozed' : '');
}

// App: nextRepeat. The first occurrence after `now`, stepping from the reminder's own time. Monthly keeps the original
// day of the month, clamped to short months (31 Jan -> 28 Feb -> 31 Mar).
export function nextRepeat(r, now) {
  const d = new Date(Date.parse(r.remind_at)), day = d.getDate();
  const step = () => {
    if (r.repeat === 'daily') d.setDate(d.getDate() + 1);
    else if (r.repeat === 'weekdays') { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); }
    else if (r.repeat === 'weekly') d.setDate(d.getDate() + 7);
    else { d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  };
  do step(); while (d.getTime() <= now);
  return d.getTime();
}

// When a reminder should fire: "+30m", "+2h", "+1d", "2026-01-05 14:30", "today|tomorrow [HH:MM]" (default 09:00),
// "HH:MM" (today), or "due[-N][@HH:MM]" (N days before the task's due date, default 09:00 -> anchored to it).
// Relative times round up to the minute, like the app's presets. Returns { at, anchor?, days?, time? }.
export function parseWhen(s, now, task) {
  const v = String(s).trim().toLowerCase();
  let m;
  if ((m = v.match(/^due(?:-(\d+))?(?:@(.+))?$/))) {
    if (!task || !task.due_date) throw new Error('that task has no due date');
    const time = m[2] ? normHHMM(m[2]) : '09:00';
    if (!time) throw new Error(`Bad time "${m[2]}" (use HH:MM)`);
    const days = Number(m[1] || 0);
    return { at: anchorAt(task.due_date, days, time), anchor: 'due', days, time };
  }
  if (v.startsWith('+')) {
    const rest = v.slice(1), d = rest.match(/^(\d+)d$/);
    return { at: Math.ceil((now + (d ? Number(d[1]) * DAY : parseDuration(rest))) / MIN) * MIN };
  }
  if ((m = v.match(/^(\d{4}-\d{2}-\d{2})[ t](\d{1,2}:\d{2})$/))) { const t = normHHMM(m[2]); if (t) return { at: localMs(m[1], t) }; }
  if ((m = v.match(/^(today|tomorrow)(?:\s+(\d{1,2}:\d{2}))?$/))) {
    const t = m[2] ? normHHMM(m[2]) : '09:00';
    if (t) { const d = new Date(now); if (m[1] === 'tomorrow') d.setDate(d.getDate() + 1); return { at: localMs(todayStr(d.getTime()), t) }; }
  }
  if ((m = v.match(/^(\d{1,2}:\d{2})$/)) && normHHMM(m[1])) return { at: localMs(todayStr(now), normHHMM(m[1])) };
  throw new Error(`Bad time "${s}" (use +30m, +2h, +1d, today 17:00, tomorrow, 2026-01-05 14:30 or due-1@09:00)`);
}

// Row the app writes for a new reminder (remRow): empty title/note and no snooze, fired or done time by default.
export function reminderRow(userId, { taskId = null, title = '', note = '', at, repeat = 'none', anchor = null, days = 0, time = null }, now) {
  return {
    id: randomUUID(), user_id: userId, task_id: taskId, title, note, remind_at: iso(at), snooze_until: null,
    anchor, anchor_days: days || 0, anchor_time: time, repeat, status: 'pending', fired_at: null, done_at: null, created_at: iso(now),
  };
}

const liveOf = (rows) => rows.filter((r) => r.status === 'pending').sort((a, b) => remEff(a) - remEff(b));

// App: setTaskRem. One pending reminder per task: with one already there, the first keeps its id and takes the new
// values (anchor/repeat/note/title reset first, snooze and done cleared), extra ones are deleted; otherwise a new row.
// `pending` = the task's pending reminders. Returns { insert, update, del, activity } -- activity is the task's 'field' entry.
export function setTaskReminder(userId, taskId, pending, o, now) {
  if (o.at == null) throw new Error('Pick a time for the reminder');
  const cur = liveOf(pending);
  if (!cur.length) {
    const row = reminderRow(userId, { ...o, taskId }, now);
    return { insert: row, update: null, del: [], activity: { field: 'Reminder', from: '', to: 'Set for ' + fmtWhen(o.at, now) } };
  }
  const r = cur[0];
  const patch = {
    task_id: taskId, anchor: o.anchor || null, anchor_days: o.days || 0, anchor_time: o.time || null, repeat: o.repeat || 'none',
    note: o.note || '', title: o.title || '', remind_at: iso(o.at), status: 'pending', snooze_until: null, done_at: null,
  };
  if (r.fired_at && Date.parse(r.fired_at) >= o.at) patch.fired_at = null;
  return { insert: null, update: { id: r.id, patch }, del: cur.slice(1).map((x) => x.id),
    activity: { field: 'Reminder', from: fmtWhen(remEff(r), now), to: fmtWhen(o.at, now) } };
}

// App: remDone. A repeating reminder moves to its next time (no activity); a one-off becomes done (logged).
export function reminderDone(r, now) {
  if (r.repeat && r.repeat !== 'none') return { patch: { remind_at: iso(nextRepeat(r, now)), snooze_until: null }, activity: null };
  return { patch: { status: 'done', done_at: iso(now), snooze_until: null },
    activity: { field: 'Reminder', from: fmtWhen(Date.parse(r.remind_at), now), to: 'Done' } };
}

// App: remSnooze. `kind`: a duration ("10m", "1h", "2h30m") or "tomorrow" (9:00 tomorrow).
export function reminderSnooze(kind, now) {
  const k = String(kind).trim().toLowerCase();
  let at;
  if (k === 'tomorrow') { const d = new Date(now); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); at = d.getTime(); }
  else at = now + parseDuration(k);
  return { snooze_until: iso(at), status: 'pending' };
}

// App: remReopen. Back to pending; the task's other pending reminders are dropped; a past time is snoozed to ~1 h ahead.
export function reminderReopen(r, others, now) {
  const patch = { status: 'pending', done_at: null };
  if (Date.parse(r.remind_at) <= now) patch.snooze_until = iso(Math.ceil((now + HOUR) / MIN) * MIN);
  return { patch, del: r.task_id ? others.filter((x) => x.id !== r.id && x.task_id === r.task_id && x.status === 'pending').map((x) => x.id) : [] };
}

// App: remSave (editing from the Reminders page). `ch`: any of { title, note, at, repeat, taskId (null = unlink) }.
// No activity is logged. Moving the time drops the snooze and the due-date anchor; relinking drops the anchor;
// another pending reminder on the target task is deleted; a done reminder moved into the future is pending again.
export function reminderEdit(r, ch, others, now) {
  const f = {
    title: ch.title ?? r.title, note: ch.note ?? r.note, repeat: ch.repeat ?? r.repeat,
    at: ch.at ?? Date.parse(r.remind_at), taskId: ch.taskId === undefined ? r.task_id : ch.taskId,
  };
  if (!f.title.trim() && !f.taskId) throw new Error('Type what to be reminded about, or pick a task');
  const moved = f.at !== Date.parse(r.remind_at), relinked = (r.task_id || '') !== (f.taskId || '');
  const patch = { title: f.title.trim(), note: f.note.trim(), task_id: f.taskId || null, repeat: f.repeat, remind_at: iso(f.at) };
  if (moved) { patch.snooze_until = null; if (r.fired_at && Date.parse(r.fired_at) >= f.at) patch.fired_at = null; }
  if (moved || relinked) patch.anchor = null;
  if (r.status === 'done' && f.at > now) { patch.status = 'pending'; patch.done_at = null; }
  const del = f.taskId ? others.filter((x) => x.id !== r.id && x.task_id === f.taskId && x.status === 'pending').map((x) => x.id) : [];
  return { patch, del };
}

// App: remDel's activity entry.
export const reminderRemovedData = (r, now) => ({ field: 'Reminder', from: fmtWhen(Date.parse(r.remind_at), now), to: 'Removed' });

// Which reminder a user means: the pending one on a task (or, failing that, its latest done one), or a unique id prefix.
export function resolveReminder(rows, ref) {
  const k = String(ref ?? '').trim().toLowerCase();
  if (!k) throw new Error('give a reminder id or a task id');
  const mine = rows.filter((r) => r.task_id && r.task_id.toLowerCase() === k);
  if (mine.length) {
    const live = liveOf(mine);
    return live[0] || [...mine].sort((a, b) => (b.done_at || '').localeCompare(a.done_at || ''))[0];
  }
  const hits = rows.filter((r) => r.id.toLowerCase().startsWith(k));
  if (hits.length === 1) return hits[0];
  throw new Error(hits.length ? `"${ref}" matches ${hits.length} reminders; use more of the id` : `no reminder "${ref}" (use its id or its task id from \`wt remind\`)`);
}
