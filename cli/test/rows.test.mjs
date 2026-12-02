import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nextTaskId, resolveStatus, DEFAULT_STATUSES, newTaskRow, activityRow, timeEntryRow, parseDuration, fmtDur,
  parseDay, fieldChanges, cutoffAfter, normTimer, NO_TIMER, closeSegment, rulesOf, statusRule, timerActionOnStatus, dailyStopDue, timerEntryRow, normHHMM,
  deriveRelations,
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
