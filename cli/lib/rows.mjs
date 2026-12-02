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
}, now) {
  return {
    user_id: userId, id, parent_id: parentId, title, description, status, priority,
    project, tags: [], url, start_date: startDate, due_date: dueDate, estimate: 0,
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
const FIELD_LABEL = { title: 'Title', description: 'Description', priority: 'Priority', project: 'Project', url: 'URL', start_date: 'Start date', due_date: 'Due date' };
const fmtField = (col, v) => {
  if (v == null) return '';
  if (col === 'priority') return v[0].toUpperCase() + v.slice(1);
  if (col === 'description') return v.length > 60 ? v.slice(0, 59) + '…' : v;
  return String(v);
};

// Diff wanted column values against a task row: the update patch plus one activity entry per changed column.
export function fieldChanges(task, wanted) {
  const patch = {}, activity = [];
  for (const [col, v] of Object.entries(wanted)) {
    if (v === undefined || !(col in FIELD_LABEL)) continue;
    if ((task[col] ?? null) === (v ?? null) || (task[col] ?? '') === (v ?? '')) continue;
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
