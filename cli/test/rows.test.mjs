import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nextTaskId, resolveStatus, DEFAULT_STATUSES, newTaskRow, activityRow, timeEntryRow, parseDuration, fmtDur,
  parseDay, fieldChanges, cutoffAfter, normTimer, NO_TIMER, closeSegment, rulesOf, statusRule, timerActionOnStatus, dailyStopDue, timerEntryRow, normHHMM,
  deriveRelations, commentRow, resolveComment, commentEdit, commentDeleteData, resolveEntry, entryLabel, entryDeleteData,
  parseTags, parseEstimate, anchorAt, remindersOnDue, remindersOnClose,
  fmtWhen, relWhen, remLabel, nextRepeat, parseWhen, reminderRow, setTaskReminder, reminderDone, reminderSnooze,
  reminderReopen, reminderEdit, reminderRemovedData, resolveReminder,
} from '../lib/rows.mjs';

test('nextTaskId matches the app (min CU-101)', () => {
  assert.equal(nextTaskId([]), 'CU-101');
  assert.equal(nextTaskId([{ id: 'CU-105' }, { id: 'CU-99' }]), 'CU-106');
});

test('resolveStatus by id or name', () => {
  assert.equal(resolveStatus(DEFAULT_STATUSES, 'in progress').id, 's2');
  assert.equal(resolveStatus(DEFAULT_STATUSES, 'S5').name, 'Done');
  assert.equal(resolveStatus(DEFAULT_STATUSES, 'nope'), null);
});

test('task row has exactly the columns the app upserts', () => {
  const r = newTaskRow('u', 'CU-101', { title: 'x', status: 's1', project: 'P' }, 0);
  assert.deepEqual(Object.keys(r).sort(), ['created_at', 'description', 'due_date', 'estimate', 'id', 'parent_id',
    'priority', 'project', 'start_date', 'status', 'tags', 'title', 'updated_at', 'url', 'user_id'].sort());
  assert.equal(r.priority, 'normal');
  assert.deepEqual(r.tags, []);
});

test('activity and time rows', () => {
  const a = activityRow('u', 'CU-101', 'status', { from: 's1', to: 's2' }, 0);
  assert.deepEqual(Object.keys(a).sort(), ['at', 'data', 'id', 'task_id', 'type', 'user_id']);
  const t = timeEntryRow('u', 'CU-101', 0, 60000, '');
  assert.equal(t.manual, true);
  assert.throws(() => timeEntryRow('u', 'x', 5, 5));
});

test('parseDay', () => {
  const now = new Date('2026-12-01T10:00:00').getTime();
  assert.equal(parseDay('today', now), '2026-12-01');
  assert.equal(parseDay('+7', now), '2026-12-08');
  assert.equal(parseDay('+1', new Date('2026-12-31T10:00:00').getTime()), '2027-01-01');
  assert.equal(parseDay('2026-12-05'), '2026-12-05');
  assert.equal(parseDay('none'), null);
  assert.throws(() => parseDay('12/05/2026'));
});

test('fieldChanges logs only changed columns, in the app format', () => {
  const t = { title: 'a', description: '', priority: 'normal', due_date: null, status: 's1' };
  const { patch, activity } = fieldChanges(t, { title: 'b', description: '', priority: 'high', due_date: '2026-12-08', status: 's2' });
  assert.deepEqual(patch, { title: 'b', priority: 'high', due_date: '2026-12-08' });
  assert.deepEqual(activity, [
    { field: 'Title', from: 'a', to: 'b' },
    { field: 'Priority', from: 'Normal', to: 'High' },
    { field: 'Due date', from: '', to: '2026-12-08' },
  ]);
  assert.deepEqual(fieldChanges(t, { due_date: null, title: undefined }).patch, {});
});

test('durations', () => {
  assert.equal(parseDuration('1h30m'), 90 * 60000);
  assert.equal(parseDuration('45m'), 45 * 60000);
  assert.equal(parseDuration('1.5h'), 90 * 60000);
  assert.equal(parseDuration('20'), 20 * 60000);
  assert.throws(() => parseDuration('abc'));
  assert.equal(fmtDur(90 * 60000), '1h 30m');
});

// ---- one timer + status rules ----
const L = (y, mo, d, h = 0, mi = 0, sec = 0) => new Date(y, mo - 1, d, h, mi, sec).getTime();
const ST = [
  { id: 's1', name: 'To Do', done: false },
  { id: 's2', name: 'In Progress', done: false },
  { id: 's6', name: 'Paused', done: false },
  { id: 's5', name: 'Done', done: true },
];

test('cutoffAfter: before, at/after the cutoff, next day', () => {
  assert.equal(cutoffAfter(L(2026, 12, 1, 10), '19:00'), L(2026, 12, 1, 19));
  assert.equal(cutoffAfter(L(2026, 12, 1, 19, 0, 1), '19:00'), L(2026, 12, 2, 19));
  assert.equal(cutoffAfter(L(2026, 12, 1, 19), '19:00'), L(2026, 12, 2, 19)); // strictly after
  assert.equal(cutoffAfter(L(2026, 12, 31, 20), '7:05'), L(2027, 1, 1, 7, 5));
  assert.throws(() => cutoffAfter(0, '25:00'));
  assert.equal(normHHMM('7:05'), '07:05');
});

test('normTimer: single shape, orphan task, per-task map flagged', () => {
  assert.deepEqual(normTimer({ taskId: 'CU-1', running: true, segStart: 99, session: 3 }), { taskId: 'CU-1', running: true, segStart: 99, session: 3 });
  assert.deepEqual(normTimer({ taskId: 'CU-1', running: false, segStart: null, session: 3 }), { taskId: 'CU-1', running: false, segStart: null, session: 3 });
  assert.deepEqual(normTimer({ taskId: 'CU-1', running: true, segStart: 99 }, ['CU-9']), NO_TIMER);
  assert.deepEqual(normTimer(null), NO_TIMER);
  assert.equal(normTimer({ running: { 'CU-1': 5 } }).multi, true);
  assert.equal(normTimer({ running: {} }).multi, true); // still the per-task app's shape
});

test('closeSegment: pause keeps the task, stop clears it, under 1s logs nothing', () => {
  const tm = { taskId: 'CU-1', running: true, segStart: 1000, session: 5000 };
  const p = closeSegment(tm, 61000);
  assert.deepEqual(p.timer, { taskId: 'CU-1', running: false, segStart: null, session: 65000 });
  assert.deepEqual(p.entry, { taskId: 'CU-1', start: 1000, end: 61000 });
  const s = closeSegment(tm, 61000, true);
  assert.deepEqual(s.timer, NO_TIMER);
  assert.equal(s.sessionMs, 65000);
  assert.equal(closeSegment(tm, 1500).entry, null);
  assert.equal(closeSegment({ ...tm, running: false, segStart: null }, 9e9, true).entry, null);
});

test('rulesOf: stored rules win; old settings get the start rule', () => {
  const rules = [{ id: 'x', on: true, when: 'pause', from: '', to: 's6' }];
  assert.equal(rulesOf({ rules }), rules);
  assert.deepEqual(rulesOf({ on: false, from: 's1', to: 's2' }), [{ id: 'r1', on: false, when: 'start', from: 's1', to: 's2' }]);
  assert.deepEqual(rulesOf(undefined), []);
});

test('statusRule: first enabled match, condition, missing or same status, no done target on start', () => {
  const R = [
    { id: 'a', on: false, when: 'start', from: '', to: 's6' },
    { id: 'b', on: true, when: 'start', from: 's1', to: 's2' },
    { id: 'c', on: true, when: 'start', from: '', to: 's5' },
    { id: 'd', on: true, when: 'pause', from: 's2', to: 's6' },
    { id: 'e', on: true, when: 'stop', from: '', to: 'gone' },
  ];
  assert.equal(statusRule(R, ST, 'start', { status: 's1' }).id, 'b');
  assert.equal(statusRule(R, ST, 'start', { status: 's6' }), null); // c targets a closed status
  assert.equal(statusRule(R, ST, 'pause', { status: 's2' }).id, 'd');
  assert.equal(statusRule(R, ST, 'pause', { status: 's1' }), null);
  assert.equal(statusRule(R, ST, 'stop', { status: 's2' }), null); // unknown target
  assert.equal(statusRule([{ id: 'f', on: true, when: 'daily', from: '', to: 's6' }], ST, 'daily', { status: 's6' }), null); // already there
});

test('timerActionOnStatus: closed always stops; enter rules start/pause/stop only when they change something', () => {
  const R = [{ id: 'a', on: true, when: 'enter', from: 's2', to: 'start' }, { id: 'b', on: true, when: 'enter', from: 's6', to: 'pause' }];
  const run = { taskId: 'CU-1', running: true, segStart: 1, session: 0 }, idle = NO_TIMER;
  assert.equal(timerActionOnStatus(R, ST, run, 'CU-1', 's5'), 'stop');
  assert.equal(timerActionOnStatus(R, ST, run, 'CU-2', 's5'), null);
  assert.equal(timerActionOnStatus(R, ST, idle, 'CU-1', 's2'), 'start');
  assert.equal(timerActionOnStatus(R, ST, run, 'CU-1', 's2'), null);
  assert.equal(timerActionOnStatus(R, ST, run, 'CU-2', 's2'), 'start'); // switches tasks
  assert.equal(timerActionOnStatus(R, ST, run, 'CU-1', 's6'), 'pause');
  assert.equal(timerActionOnStatus(R, ST, idle, 'CU-1', 's6'), null);
  assert.equal(timerActionOnStatus(R, ST, idle, 'CU-1', 's1'), null);
});

test('dailyStopDue: off by default, first cutoff after the start, paused timers left alone', () => {
  const tm = { taskId: 'CU-1', running: true, segStart: L(2026, 12, 1, 10), session: 0 };
  assert.equal(dailyStopDue(tm, {}, L(2026, 12, 3, 9)), null);
  assert.equal(dailyStopDue(tm, { stopOn: true, stopAt: '19:00' }, L(2026, 12, 1, 18)), null);
  assert.equal(dailyStopDue(tm, { stopOn: true, stopAt: '19:00' }, L(2026, 12, 3, 9)), L(2026, 12, 1, 19));
  assert.equal(dailyStopDue(tm, { stopOn: true }, L(2026, 12, 1, 19)), L(2026, 12, 1, 19));
  assert.equal(dailyStopDue({ ...tm, running: false, segStart: null }, { stopOn: true }, L(2026, 12, 3)), null);
});

test('timerEntryRow is non-manual', () => {
  const r = timerEntryRow('u', 'CU-1', 0, 60000);
  assert.equal(r.manual, false);
  assert.equal(r.note, '');
});

const ev = (task_id, type, data, at) => ({ task_id, type, data, at: new Date(at).toISOString() });
test('deriveRelations: pair written on both tasks, seen from each side', () => {
  const r = deriveRelations([ev('A', 'linked', { rel: 'blocks', other: 'B' }, 1000), ev('B', 'linked', { rel: 'blocked_by', other: 'A' }, 1000)], ['A', 'B']);
  assert.deepEqual(r.get('A'), [{ id: 'B', rel: 'blocks' }]);
  assert.deepEqual(r.get('B'), [{ id: 'A', rel: 'blocked_by' }]);
});
test('deriveRelations: a half-written pair still counts; latest event wins; unlink removes', () => {
  const half = deriveRelations([ev('B', 'linked', { rel: 'blocked_by', other: 'A' }, 1000)], ['A', 'B']);
  assert.deepEqual(half.get('A'), [{ id: 'B', rel: 'blocks' }]);
  const changed = deriveRelations([ev('A', 'linked', { rel: 'link', other: 'B' }, 1000), ev('B', 'linked', { rel: 'blocks', other: 'A' }, 2000)], ['A', 'B']);
  assert.deepEqual(changed.get('A'), [{ id: 'B', rel: 'blocked_by' }]);
  const gone = deriveRelations([ev('A', 'linked', { rel: 'link', other: 'B' }, 1000), ev('B', 'unlinked', { other: 'A' }, 3000)], ['A', 'B']);
  assert.equal(gone.size, 0);
});
test('deriveRelations: ids that no longer exist and other activity are ignored', () => {
  const r = deriveRelations([ev('A', 'linked', { rel: 'link', other: 'Z' }, 1000), ev('A', 'status', { from: 's1', to: 's2' }, 1000), ev('A', 'linked', { other: 'A' }, 1000)], ['A', 'B']);
  assert.equal(r.size, 0);
});

test('resolveComment by number (oldest first) or id prefix', () => {
  const cs = [
    { id: 'bbbb2222', text: 'second', created_at: '2026-01-02T00:00:00.000Z' },
    { id: 'aaaa1111', text: 'first', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'aaaa9999', text: 'third', created_at: '2026-01-03T00:00:00.000Z' },
  ];
  assert.equal(resolveComment(cs, '1').text, 'first');
  assert.equal(resolveComment(cs, '3').text, 'third');
  assert.equal(resolveComment(cs, 'bbbb').text, 'second');
  assert.throws(() => resolveComment(cs, 'aaaa'), /matches 2/);
  assert.throws(() => resolveComment(cs, '7'), /no comment/);
  assert.throws(() => resolveComment(cs, ''), /number or id/);
});

test('commentEdit mirrors the app: trims, skips no-ops, logs from/to', () => {
  const c = commentRow('u', 'CU-101', 'old', 0);
  assert.equal(commentEdit(c, '  old ', 5), null);
  assert.throws(() => commentEdit(c, '   ', 5), /empty/);
  const e = commentEdit(c, ' new text ', 5000);
  assert.deepEqual(e.patch, { text: 'new text', edited_at: new Date(5000).toISOString() });
  assert.deepEqual(e.activity, { cid: c.id, from: 'old', text: 'new text' });
  assert.deepEqual(commentDeleteData(c), { cid: c.id, text: 'old' });
});

test('resolveEntry by number (earliest first) or id prefix', () => {
  const es = [
    { id: 'bb11', started_at: '2026-01-02T10:00:00.000Z' },
    { id: 'aa11', started_at: '2026-01-01T10:00:00.000Z' },
  ];
  assert.equal(resolveEntry(es, '1').id, 'aa11');
  assert.equal(resolveEntry(es, 'bb').id, 'bb11');
  assert.throws(() => resolveEntry(es, '9'), /no time entry/);
});

test('deleting a time entry logs the same text as the app', () => {
  const start = new Date(2026, 0, 5, 9, 0).getTime();
  const e = timeEntryRow('u', 'CU-101', start, start + 95 * 60000, '');
  const now = new Date(2026, 5, 1).getTime();
  assert.equal(entryLabel(e, now), '1h 35m on 5 Jan');
  assert.equal(entryLabel(e, new Date(2027, 5, 1).getTime()), '1h 35m on 5 Jan 26');
  assert.deepEqual(entryDeleteData(e, now), { field: 'Time entry', from: '1h 35m on 5 Jan', to: 'deleted' });
  assert.equal(entryLabel(timeEntryRow('u', 'x', start, start + 45 * 60000), now), '45m on 5 Jan');
});

test('tags and estimate: parsed like the app and logged as field changes', () => {
  assert.deepEqual(parseTags(' a, b ,,c '), ['a', 'b', 'c']);
  assert.deepEqual(parseTags(''), []);
  assert.equal(parseEstimate('1.5'), 1.5);
  assert.equal(parseEstimate('none'), 0);
  assert.throws(() => parseEstimate('abc'), /Bad estimate/);
  assert.throws(() => parseEstimate('-2'), /Bad estimate/);
  const t = { tags: ['a'], estimate: '3' };
  assert.deepEqual(fieldChanges(t, { tags: ['a'], estimate: 3 }), { patch: {}, activity: [] });
  const c = fieldChanges(t, { tags: ['a', 'b'], estimate: 0 });
  assert.deepEqual(c.patch, { tags: ['a', 'b'], estimate: 0 });
  assert.deepEqual(c.activity, [{ field: 'Tags', from: 'a', to: 'a, b' }, { field: 'Estimate', from: '3h', to: '' }]);
  const r = newTaskRow('u', 'CU-101', { title: 'x', status: 's1', project: 'P', tags: ['z'], estimate: 2 }, 0);
  assert.deepEqual([r.tags, r.estimate], [['z'], 2]);
});

test('reminders follow a changed due date; closing a task clears its pending ones', () => {
  const now = new Date(2026, 0, 1).getTime();
  const rem = (o) => ({ id: 'r', task_id: 'CU-101', anchor: 'due', anchor_days: 1, anchor_time: '09:00', status: 'pending', fired_at: null, ...o });
  const task = { id: 'CU-101', due_date: '2026-02-10' };
  const at = anchorAt('2026-02-10', 1, '09:00');
  assert.equal(at, new Date(2026, 1, 9, 9, 0).getTime());
  const [m] = remindersOnDue([rem({ fired_at: new Date(at - 1000).toISOString() }), rem({ id: 'x', anchor: null }), rem({ id: 'y', status: 'done' }), rem({ id: 'z', task_id: 'CU-9' })], task, now);
  assert.equal(m.id, 'r');
  assert.deepEqual(m.patch, { remind_at: new Date(at).toISOString(), snooze_until: null }); // fired before the new time: unchanged
  assert.equal(remindersOnDue([rem({ fired_at: new Date(at + 1000).toISOString() })], task, now)[0].patch.fired_at, null);
  assert.deepEqual(remindersOnDue([rem()], { ...task, due_date: null }, now), [{ id: 'r', patch: { anchor: null } }]);
  const closed = remindersOnClose([rem({ anchor: null }), rem({ id: 'd', status: 'done' }), rem({ id: 'o', task_id: 'CU-9' })], 'CU-101', now);
  assert.deepEqual(closed, [{ id: 'r', patch: { status: 'done', done_at: new Date(now).toISOString() } }]);
});

// ---- reminders ----
const LT = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const I = (ms) => new Date(ms).toISOString();
const NOW = LT(2026, 1, 14, 10, 0); // Wed 14 Jan 2026 10:00
const R = (o = {}) => ({ id: 'r1', user_id: 'u', task_id: 'CU-101', title: '', note: '', remind_at: I(LT(2026, 1, 15, 9)), snooze_until: null,
  anchor: null, anchor_days: 0, anchor_time: null, repeat: 'none', status: 'pending', fired_at: null, done_at: null, created_at: I(NOW), ...o });

test('reminder row has exactly the columns the app upserts', () => {
  const r = reminderRow('u', { at: NOW }, NOW);
  assert.deepEqual(Object.keys(r).sort(), ['anchor', 'anchor_days', 'anchor_time', 'created_at', 'done_at', 'fired_at', 'id', 'note',
    'remind_at', 'repeat', 'snooze_until', 'status', 'task_id', 'title', 'user_id']);
  assert.deepEqual([r.title, r.note, r.repeat, r.status, r.task_id, r.snooze_until, r.fired_at, r.done_at, r.anchor], ['', '', 'none', 'pending', null, null, null, null, null]);
});

test('fmtWhen / relWhen / remLabel match the app', () => {
  assert.equal(fmtWhen(LT(2026, 1, 14, 17, 5), NOW), 'Today 17:05');
  assert.equal(fmtWhen(LT(2026, 1, 15, 9), NOW), 'Tomorrow 09:00');
  assert.equal(fmtWhen(LT(2026, 1, 13, 9), NOW), 'Yesterday 09:00');
  assert.equal(fmtWhen(LT(2026, 1, 16, 9), NOW), 'Friday 09:00');          // 2..6 days: long weekday
  assert.equal(fmtWhen(LT(2026, 1, 21, 9), NOW), 'Wed 21 Jan 09:00');       // a week or more: short weekday + date
  assert.equal(fmtWhen(LT(2025, 12, 31, 9), NOW), 'Wed 31 Dec 2025'.replace('Wed 31 Dec 2025', '31 Dec 2025') + ' 09:00'); // other year: no weekday
  assert.equal(relWhen(NOW + 5 * 60000, NOW), 'in 5 min');
  assert.equal(relWhen(NOW - 2 * 3600000, NOW), '2 h ago');
  assert.equal(relWhen(NOW + 20000, NOW), 'now');
  assert.equal(remLabel(R({ anchor: 'due', anchor_days: 1, repeat: 'weekly', snooze_until: I(LT(2026, 1, 14, 12)) }), NOW),
    'Today 12:00 · 1 day before due · ↻ Weekly · snoozed');
});

test('nextRepeat: daily, weekdays, weekly, monthly (clamped), always after now', () => {
  const at = (y, mo, d, h = 9) => R({ remind_at: I(LT(y, mo, d, h)) });
  assert.equal(nextRepeat({ ...at(2026, 1, 14), repeat: 'daily' }, NOW), LT(2026, 1, 15, 9));
  assert.equal(nextRepeat({ ...at(2026, 1, 10), repeat: 'daily' }, NOW), LT(2026, 1, 15, 9)); // skips the missed days
  assert.equal(nextRepeat({ ...at(2026, 1, 16), repeat: 'weekdays' }, LT(2026, 1, 16, 8)), LT(2026, 1, 19, 9)); // Fri -> Mon
  assert.equal(nextRepeat({ ...at(2026, 1, 14), repeat: 'weekly' }, NOW), LT(2026, 1, 21, 9));
  assert.equal(nextRepeat({ ...at(2026, 1, 31), repeat: 'monthly' }, LT(2026, 1, 31, 11)), LT(2026, 2, 28, 9)); // clamp
  assert.equal(nextRepeat({ ...at(2026, 1, 31), repeat: 'monthly' }, LT(2026, 3, 1)), LT(2026, 3, 31, 9));       // back to the 31st
});

test('parseWhen: relative, absolute, today/tomorrow, bare time, due-anchored', () => {
  assert.equal(parseWhen('+30m', NOW).at, NOW + 30 * 60000);
  assert.equal(parseWhen('+2h', NOW + 20000).at, LT(2026, 1, 14, 12, 1));       // rounded up to the minute
  assert.equal(parseWhen('+1d', NOW).at, NOW + 86400000);
  assert.equal(parseWhen('2026-02-03 14:30', NOW).at, LT(2026, 2, 3, 14, 30));
  assert.equal(parseWhen('tomorrow', NOW).at, LT(2026, 1, 15, 9));
  assert.equal(parseWhen('today 17:00', NOW).at, LT(2026, 1, 14, 17));
  assert.equal(parseWhen('8:15', NOW).at, LT(2026, 1, 14, 8, 15));
  const task = { id: 'CU-101', due_date: '2026-02-10' };
  assert.deepEqual(parseWhen('due', NOW, task), { at: LT(2026, 2, 10, 9), anchor: 'due', days: 0, time: '09:00' });
  assert.deepEqual(parseWhen('due-1@17:30', NOW, task), { at: LT(2026, 2, 9, 17, 30), anchor: 'due', days: 1, time: '17:30' });
  assert.throws(() => parseWhen('due', NOW, { id: 'x', due_date: null }), /no due date/);
  assert.throws(() => parseWhen('someday', NOW), /Bad time/);
  assert.throws(() => parseWhen('2026-02-03 25:00', NOW), /Bad time/);
});

test('setTaskReminder: new row, or replace the first and drop extras, as setTaskRem does', () => {
  const at = LT(2026, 1, 20, 9);
  const fresh = setTaskReminder('u', 'CU-101', [], { at, repeat: 'daily', note: 'n' }, NOW);
  assert.equal(fresh.insert.task_id, 'CU-101');
  assert.deepEqual([fresh.insert.repeat, fresh.insert.note, fresh.update, fresh.del], ['daily', 'n', null, []]);
  assert.deepEqual(fresh.activity, { field: 'Reminder', from: '', to: 'Set for Tuesday 09:00' });
  const a = R({ id: 'a', remind_at: I(LT(2026, 1, 15, 9)), repeat: 'weekly', note: 'old', title: 'T', anchor: 'due', anchor_days: 2, anchor_time: '09:00', fired_at: I(LT(2026, 1, 22)), snooze_until: I(LT(2026, 1, 15, 12)) });
  const b = R({ id: 'b', remind_at: I(LT(2026, 1, 18, 9)) });
  const rep = setTaskReminder('u', 'CU-101', [b, a, R({ id: 'd', status: 'done' })], { at }, NOW);
  assert.equal(rep.insert, null);
  assert.equal(rep.update.id, 'a');                       // earliest effective time keeps its row
  assert.deepEqual(rep.del, ['b']);
  assert.deepEqual(rep.update.patch, { task_id: 'CU-101', anchor: null, anchor_days: 0, anchor_time: null, repeat: 'none', note: '', title: '',
    remind_at: I(at), status: 'pending', snooze_until: null, done_at: null, fired_at: null });
  assert.deepEqual(rep.activity, { field: 'Reminder', from: 'Tomorrow 12:00', to: 'Tuesday 09:00' }); // from uses the snooze time
});

test('reminderDone: repeats advance silently, one-offs finish and log', () => {
  const rep = reminderDone(R({ repeat: 'daily', remind_at: I(LT(2026, 1, 14, 9)), snooze_until: I(NOW) }), NOW);
  assert.deepEqual(rep, { patch: { remind_at: I(LT(2026, 1, 15, 9)), snooze_until: null }, activity: null });
  const one = reminderDone(R({ snooze_until: I(LT(2026, 1, 16, 9)) }), NOW);
  assert.deepEqual(one.patch, { status: 'done', done_at: I(NOW), snooze_until: null });
  assert.deepEqual(one.activity, { field: 'Reminder', from: 'Tomorrow 09:00', to: 'Done' }); // r.at, not the snooze
});

test('reminderSnooze and reminderReopen', () => {
  assert.deepEqual(reminderSnooze('10m', NOW), { snooze_until: I(NOW + 600000), status: 'pending' });
  assert.equal(reminderSnooze('tomorrow', NOW).snooze_until, I(LT(2026, 1, 15, 9)));
  assert.throws(() => reminderSnooze('soon', NOW), /Bad duration/);
  const old = R({ id: 'o', status: 'done', remind_at: I(LT(2026, 1, 10, 9)), done_at: I(LT(2026, 1, 10, 9)) });
  const x = reminderReopen(old, [old, R({ id: 'p' }), R({ id: 'q', task_id: 'CU-9' }), R({ id: 's', status: 'done' })], NOW);
  assert.deepEqual(x.patch, { status: 'pending', done_at: null, snooze_until: I(LT(2026, 1, 14, 11)) });
  assert.deepEqual(x.del, ['p']);
  const fut = reminderReopen(R({ status: 'done' }), [], NOW);
  assert.deepEqual(fut.patch, { status: 'pending', done_at: null });
});

test('reminderEdit follows remSave: anchor/snooze rules, relinking, reopening, no activity', () => {
  const r = R({ anchor: 'due', anchor_days: 1, snooze_until: I(NOW), fired_at: I(LT(2026, 1, 20)) });
  const same = reminderEdit(r, { note: ' hi ' }, [], NOW);
  assert.deepEqual(same.patch, { title: '', note: 'hi', task_id: 'CU-101', repeat: 'none', remind_at: r.remind_at }); // time kept: anchor and snooze stay
  const moved = reminderEdit(r, { at: LT(2026, 1, 25, 9) }, [], NOW);
  assert.equal(moved.patch.snooze_until, null); assert.equal(moved.patch.anchor, null); assert.equal(moved.patch.fired_at, undefined);
  assert.equal(reminderEdit(r, { at: LT(2026, 1, 19, 9) }, [], NOW).patch.fired_at, null);  // fired at/after the new time
  const other = R({ id: 'z', task_id: 'CU-200' });
  const relink = reminderEdit(r, { taskId: 'CU-200' }, [r, other, R({ id: 'w', task_id: 'CU-200', status: 'done' })], NOW);
  assert.equal(relink.patch.anchor, null); assert.deepEqual(relink.del, ['z']);
  const unlink = reminderEdit(R({ title: 'x' }), { taskId: null }, [], NOW);
  assert.equal(unlink.patch.task_id, null);
  assert.throws(() => reminderEdit(R(), { taskId: null }, [], NOW), /Type what to be reminded/);
  const reopened = reminderEdit(R({ status: 'done', done_at: I(NOW) }), { at: LT(2026, 2, 1, 9) }, [], NOW);
  assert.deepEqual([reopened.patch.status, reopened.patch.done_at], ['pending', null]);
  assert.equal(reminderEdit(R({ status: 'done', remind_at: I(LT(2026, 1, 10, 9)) }), { note: 'n' }, [], NOW).patch.status, undefined); // past: stays done
  assert.equal(reminderEdit(R({ status: 'done' }), { note: 'n' }, [], NOW).patch.status, 'pending'); // future time: pending again, as the app does
});

test('reminder removal activity and ref lookup', () => {
  assert.deepEqual(reminderRemovedData(R(), NOW), { field: 'Reminder', from: 'Tomorrow 09:00', to: 'Removed' });
  const rows = [R({ id: 'aaa111', task_id: 'CU-1' }), R({ id: 'aab222', task_id: null, title: 'x' }), R({ id: 'ccc333', task_id: 'CU-2', status: 'done', done_at: I(NOW) })];
  assert.equal(resolveReminder(rows, 'cu-1').id, 'aaa111');       // by task id
  assert.equal(resolveReminder(rows, 'CU-2').id, 'ccc333');       // only a done one: that
  assert.equal(resolveReminder(rows, 'ccc').id, 'ccc333');        // by id prefix
  assert.throws(() => resolveReminder(rows, 'aa'), /matches 2/);
  assert.throws(() => resolveReminder(rows, 'nope'), /no reminder/);
});
