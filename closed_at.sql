-- WorkTrack: stored closed date on tasks
-- Run once in Supabase → SQL Editor → New query → Run. Safe to re-run.
-- Until this has run, the app keeps working: it works the closed date out from each task's status history
-- and shows a notice that the date is not saved yet.
-- After it has run, the next time the app loads it fills closed_at for tasks that are already closed
-- (from their status history) and saves it.

alter table public.tasks add column if not exists closed_at timestamptz;  -- null while the task is open

create index if not exists tasks_closed_idx on public.tasks (user_id, closed_at);

notify pgrst, 'reload schema';
