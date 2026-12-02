-- Email reminders.
--
-- Students can choose to get at most one reminder email a day about their deadlines, assessments
-- and study plan. Email is off until the student turns it on in Settings. The reminders are built
-- from the assessments, study plan, goals and flashcards the student already has: nothing is
-- entered twice. A scheduled job (pg_cron, every 15 minutes) calls the `email-reminders` Edge
-- Function, which asks `email_claim_batch` who is due an email right now, sends it through the
-- email service, and records the result with `email_mark_result`.
--
-- Nothing existing is changed. The schedule and the sending function do nothing until the project
-- has been given its address (see supabase/functions/email-reminders/README.md).

create table public.email_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  enabled boolean not null default false,
  deadlines boolean not null default true,
  assessments boolean not null default true,
  study boolean not null default false,
  flashcards boolean not null default false,
  -- Days before a due date to remind: any of 7, 3, 1 and 0 (on the day).
  lead_days smallint[] not null default '{1,3}'
    check (cardinality(lead_days) between 1 and 4 and lead_days <@ '{0,1,3,7}'::smallint[]),
  -- The hour (0 to 23, in the student's time zone) from which the day's email may be sent.
  remind_hour smallint not null default 19 check (remind_hour between 0 and 23),
  -- Days for study reminders: 1 = Monday ... 7 = Sunday.
  study_days smallint[] not null default '{1,2,3,4,5}'
    check (cardinality(study_days) between 1 and 7 and study_days <@ '{1,2,3,4,5,6,7}'::smallint[]),
  -- The device time zone when the settings were saved; the Time zone setting wins when it is set.
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  -- Secret code in every email's "turn off" link, so it works without signing in.
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  updated_at timestamptz not null default now()
);

-- One row per email: what it covered and whether it was delivered.
create table public.email_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- The student's own calendar day the email belongs to.
  day date not null,
  kind text not null check (kind in ('daily', 'test')),
  status text not null check (status in ('sending', 'sent', 'failed', 'skipped')),
  items jsonb not null default '{}'::jsonb check (pg_column_size(items) < 65536),
  tries smallint not null default 1 check (tries between 1 and 5),
  provider_id text check (char_length(provider_id) <= 200),
  error text check (char_length(error) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- At most one daily email per student per day, even if two runs overlap.
create unique index email_log_daily_once on public.email_log (user_id, day) where kind = 'daily';
create index email_log_user_idx on public.email_log (user_id, created_at desc);
create index email_log_created_idx on public.email_log (created_at);

-- ---------- Security rules ----------
-- Settings are read and saved only through the functions below (they validate every value and
-- keep the unsubscribe code private). The log is readable by its own student.
alter table public.email_settings enable row level security;
alter table public.email_log enable row level security;
create policy "Read own email log" on public.email_log for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.email_settings, public.email_log from anon, authenticated;
grant select on public.email_log to authenticated;

/** A real time zone name, or null. */
create function public.email_valid_tz(p_tz text)
returns text
language sql
stable
set search_path = ''
as $$
  select name from pg_catalog.pg_timezone_names where name = p_tz limit 1
$$;

/** The signed-in student's email settings, with defaults when never saved, and the address emails go to. */
create function public.my_email_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  s public.email_settings;
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  select * into s from public.email_settings where user_id = uid;
  if not found then
    s := row(uid, false, true, true, false, false, '{1,3}', 19, '{1,2,3,4,5}', 'UTC', null, null)::public.email_settings;
  end if;
  return jsonb_build_object(
    'enabled', s.enabled, 'deadlines', s.deadlines, 'assessments', s.assessments, 'study', s.study,
    'flashcards', s.flashcards, 'lead_days', to_jsonb(s.lead_days), 'remind_hour', s.remind_hour,
    'study_days', to_jsonb(s.study_days), 'time_zone', s.time_zone, 'updated_at', s.updated_at,
    'email', (select email from auth.users where id = uid)
  );
end;
$$;

/**
 * Save the signed-in student's email settings. Only the keys given change:
 * enabled, deadlines, assessments, study, flashcards (true/false), lead_days (any of 0, 1, 3, 7),
 * remind_hour (0-23), study_days (1-7, Monday = 1), time_zone (a real time zone name).
 */
create function public.save_email_settings(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  k text;
  tz text;
  leads smallint[];
  days smallint[];
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if jsonb_typeof(p) <> 'object' then
    raise exception 'Settings must be an object' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p) loop
    if k not in ('enabled', 'deadlines', 'assessments', 'study', 'flashcards', 'lead_days', 'remind_hour', 'study_days', 'time_zone') then
      raise exception 'Unknown setting %', k using errcode = '22023';
    end if;
    if k in ('enabled', 'deadlines', 'assessments', 'study', 'flashcards') and jsonb_typeof(p -> k) <> 'boolean' then
      raise exception '% must be true or false', k using errcode = '22023';
    end if;
  end loop;
  if p ? 'time_zone' then
    tz := public.email_valid_tz(p ->> 'time_zone');
    if tz is null then
      raise exception 'Unknown time zone' using errcode = '22023';
    end if;
  end if;
  if p ? 'lead_days' then
    if jsonb_typeof(p -> 'lead_days') <> 'array' then
      raise exception 'lead_days must be a list' using errcode = '22023';
    end if;
    select array_agg(distinct x::smallint order by x::smallint) into leads from jsonb_array_elements_text(p -> 'lead_days') x;
    if leads is null or not leads <@ '{0,1,3,7}'::smallint[] then
      raise exception 'Choose at least one of 7, 3, 1 days before or on the day' using errcode = '22023';
    end if;
  end if;
  if p ? 'study_days' then
    if jsonb_typeof(p -> 'study_days') <> 'array' then
      raise exception 'study_days must be a list' using errcode = '22023';
    end if;
    select array_agg(distinct x::smallint order by x::smallint) into days from jsonb_array_elements_text(p -> 'study_days') x;
    if days is null or not days <@ '{1,2,3,4,5,6,7}'::smallint[] then
      raise exception 'Choose at least one day for study reminders' using errcode = '22023';
    end if;
  end if;
  if p ? 'remind_hour' and (jsonb_typeof(p -> 'remind_hour') <> 'number' or (p ->> 'remind_hour')::numeric not in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23)) then
    raise exception 'remind_hour must be a whole hour from 0 to 23' using errcode = '22023';
  end if;

  insert into public.email_settings (user_id) values (uid) on conflict (user_id) do nothing;
  update public.email_settings set
    enabled = coalesce((p ->> 'enabled')::boolean, enabled),
    deadlines = coalesce((p ->> 'deadlines')::boolean, deadlines),
    assessments = coalesce((p ->> 'assessments')::boolean, assessments),
    study = coalesce((p ->> 'study')::boolean, study),
    flashcards = coalesce((p ->> 'flashcards')::boolean, flashcards),
    lead_days = coalesce(leads, lead_days),
    remind_hour = coalesce((p ->> 'remind_hour')::smallint, remind_hour),
    study_days = coalesce(days, study_days),
    time_zone = coalesce(tz, time_zone),
    updated_at = now()
  where user_id = uid;
  return public.my_email_settings();
end;
$$;

/**
 * What one student's email for their day `d` would say, in their time zone `tz`, at the moment
 * p_now. Returns {"assessments": [...], "study": {...} | null}; both empty means nothing to send.
 * Only completed = false items whose due time is still ahead, on one of the chosen lead days.
 */
create function public.email_content(s public.email_settings, tz text, d date, p_now timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  day_start timestamptz := d::timestamp at time zone tz;
  day_end timestamptz := (d + 1)::timestamp at time zone tz;
  items jsonb;
  study jsonb := null;
  today jsonb;
  overdue jsonb;
  goal_kind text;
  goal_target int;
  progress int;
  cards int;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'title', a.title, 'kind', a.kind, 'unit_id', a.unit_id, 'due_at', a.due_at,
      'lead', (a.due_at at time zone tz)::date - d) order by a.due_at), '[]'::jsonb)
    into items
  from public.assessments a
  where a.user_id = s.user_id
    and not a.completed
    and a.due_at > p_now
    and ((a.due_at at time zone tz)::date - d) = any (s.lead_days)
    and case when a.kind in ('quiz', 'test', 'exam') then s.assessments else s.deadlines end;

  if s.study and extract(isodow from d)::smallint = any (s.study_days) then
    select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'kind', p.kind, 'unit_id', p.unit_id, 'target', p.target, 'minutes', p.minutes) order by p.position, p.created_at), '[]'::jsonb)
      into today
    from (select * from public.plan_items where user_id = s.user_id and day = d and status = 'todo' order by position, created_at limit 10) p;
    select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'kind', p.kind, 'unit_id', p.unit_id, 'target', p.target, 'minutes', p.minutes, 'day', p.day) order by p.day, p.position), '[]'::jsonb)
      into overdue
    from (select * from public.plan_items where user_id = s.user_id and day between d - 7 and d - 1 and status = 'todo' order by day, position limit 10) p;

    select g.kind, g.target into goal_kind, goal_target from public.study_goals g
      where g.user_id = s.user_id and g.effective_day <= d order by g.effective_day desc limit 1;
    goal_kind := coalesce(goal_kind, 'any');
    goal_target := coalesce(goal_target, 1);
    select case goal_kind
        when 'minutes' then (select coalesce(round(sum(focused_seconds) / 60.0), 0) from public.focus_sessions where user_id = s.user_id and started_at >= day_start and started_at < day_end)
        when 'lessons' then (select count(*) from public.lesson_progress where user_id = s.user_id and completed_at >= day_start and completed_at < day_end)
        when 'questions' then (select count(distinct question_id) from public.attempt_answers where user_id = s.user_id and answered_at >= day_start and answered_at < day_end)
        when 'cards' then (select count(*) from public.card_reviews where user_id = s.user_id and review_day = d)
        else (
          (select count(*) from public.focus_sessions where user_id = s.user_id and started_at >= day_start and started_at < day_end)
          + (select count(*) from public.lesson_progress where user_id = s.user_id and completed_at >= day_start and completed_at < day_end)
          + (select count(*) from public.attempt_answers where user_id = s.user_id and answered_at >= day_start and answered_at < day_end)
          + (select count(*) from public.card_reviews where user_id = s.user_id and review_day = d))
      end into progress;

    if s.flashcards then
      select count(*) into cards from public.card_schedules where user_id = s.user_id and due_at < day_end;
    end if;

    if jsonb_array_length(today) > 0 or jsonb_array_length(overdue) > 0 or progress < goal_target or coalesce(cards, 0) > 0 then
      study := jsonb_build_object(
        'today', today,
        'overdue', overdue,
        'goal', case when progress < goal_target then jsonb_build_object('kind', goal_kind, 'target', goal_target, 'progress', progress) end,
        'cards_due', case when cards > 0 then cards end);
    end if;
  end if;

  return jsonb_build_object('assessments', items, 'study', study);
end;
$$;

/** The time zone emails use: the Time zone setting when the student chose one, else the saved device zone. */
create function public.email_tz(s public.email_settings)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.email_valid_tz((select preferences ->> 'timeZone' from public.profiles where id = s.user_id)),
    public.email_valid_tz(s.time_zone),
    'UTC')
$$;

/**
 * For the sending function: claim every student whose email is due at p_now and return what to
 * send. Each claim writes the student's log row for the day first; the unique rule on that row
 * means an overlapping run gets nothing, so no student is emailed twice in a day. A failed email
 * is tried again on later runs that day, at most 3 tries in all. At most 250 emails in 24 hours.
 */
create function public.email_claim_batch(p_now timestamptz default now(), p_limit int default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
  tz text;
  loc timestamp;
  d date;
  prior record;
  content jsonb;
  lid bigint;
  jobs jsonb := '[]'::jsonb;
  recent int;
begin
  select count(*) into recent from public.email_log
    where created_at > p_now - interval '24 hours' and status <> 'skipped';
  for s in
    select es.*, u.email, p.display_name
    from public.email_settings es
    join auth.users u on u.id = es.user_id
    join public.profiles p on p.id = es.user_id
    where es.enabled and u.email is not null
    order by es.user_id
  loop
    exit when jsonb_array_length(jobs) >= least(greatest(p_limit, 1), 100) or recent >= 250;
    tz := public.email_tz(row(s.user_id, s.enabled, s.deadlines, s.assessments, s.study, s.flashcards, s.lead_days, s.remind_hour, s.study_days, s.time_zone, s.unsubscribe_token, s.updated_at)::public.email_settings);
    loc := p_now at time zone tz;
    d := loc::date;
    continue when extract(hour from loc) < s.remind_hour;

    select id, status, tries, updated_at into prior from public.email_log
      where user_id = s.user_id and day = d and kind = 'daily';
    if found and not (prior.status = 'failed' and prior.tries < 3 and prior.updated_at <= p_now - interval '10 minutes') then
      continue;
    end if;

    content := public.email_content(row(s.user_id, s.enabled, s.deadlines, s.assessments, s.study, s.flashcards, s.lead_days, s.remind_hour, s.study_days, s.time_zone, s.unsubscribe_token, s.updated_at)::public.email_settings, tz, d, p_now);
    lid := null;
    if prior.id is not null then
      update public.email_log
        set status = case when jsonb_array_length(content -> 'assessments') = 0 and content -> 'study' = 'null'::jsonb then 'skipped' else 'sending' end,
            tries = tries + 1, items = content, error = null, updated_at = p_now
        where id = prior.id and status = 'failed'
        returning case when status = 'sending' then id end into lid;
    elsif jsonb_array_length(content -> 'assessments') = 0 and content -> 'study' = 'null'::jsonb then
      -- Nothing to say today: note it, so the student is not checked again until tomorrow.
      insert into public.email_log (user_id, day, kind, status, items, created_at, updated_at)
        values (s.user_id, d, 'daily', 'skipped', content, p_now, p_now)
        on conflict (user_id, day) where kind = 'daily' do nothing;
    else
      insert into public.email_log (user_id, day, kind, status, items, created_at, updated_at)
        values (s.user_id, d, 'daily', 'sending', content, p_now, p_now)
        on conflict (user_id, day) where kind = 'daily' do nothing
        returning id into lid;
    end if;
    prior := null;
    continue when lid is null;

    recent := recent + 1;
    jobs := jobs || jsonb_build_array(content || jsonb_build_object(
      'log_id', lid, 'kind', 'daily', 'email', s.email, 'name', s.display_name, 'day', d,
      'time_zone', tz, 'unsubscribe_token', s.unsubscribe_token));
  end loop;
  return jobs;
end;
$$;

/**
 * For the sending function: a test email the student asked for from Settings (at most 3 in 24 hours).
 * It shows what today's email would contain; it is sent even when there is nothing due.
 */
create function public.email_claim_test(p_user uuid, p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.email_settings;
  tz text;
  d date;
  content jsonb;
  lid bigint;
begin
  if (select count(*) from public.email_log where user_id = p_user and kind = 'test' and created_at > p_now - interval '24 hours') >= 3 then
    raise exception 'You can send 3 test emails a day. Try again tomorrow.' using errcode = '54000';
  end if;
  insert into public.email_settings (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into s from public.email_settings where user_id = p_user;
  tz := public.email_tz(s);
  d := (p_now at time zone tz)::date;
  content := public.email_content(s, tz, d, p_now);
  insert into public.email_log (user_id, day, kind, status, items, created_at, updated_at)
    values (p_user, d, 'test', 'sending', content, p_now, p_now)
    returning id into lid;
  return content || jsonb_build_object(
    'log_id', lid, 'kind', 'test', 'email', (select email from auth.users where id = p_user),
    'name', (select display_name from public.profiles where id = p_user), 'day', d,
    'time_zone', tz, 'unsubscribe_token', s.unsubscribe_token);
end;
$$;

/** For the sending function: record whether an email was delivered. */
create function public.email_mark_result(p_log_id bigint, p_ok boolean, p_provider_id text default null, p_error text default null, p_now timestamptz default now())
returns void
language sql
security definer
set search_path = ''
as $$
  update public.email_log
    set status = case when p_ok then 'sent' else 'failed' end,
        provider_id = left(p_provider_id, 200),
        error = case when p_ok then null else left(coalesce(p_error, 'Unknown error'), 1000) end,
        updated_at = p_now
    where id = p_log_id and status = 'sending'
$$;

/** For the sending function: turn email off from the link in an email. True when a student matched. */
create function public.email_unsubscribe(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.email_settings set enabled = false, updated_at = now() where unsubscribe_token = p_token;
  return found;
end;
$$;

/** For the sending function: whether a scheduled call carries the project's secret. */
create function public.email_cron_ok(p_secret text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  expected text;
begin
  if to_regclass('vault.decrypted_secrets') is null then
    return false;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into expected using 'email_cron_secret';
  return expected is not null and length(expected) >= 32 and p_secret = expected;
end;
$$;

/**
 * Called by the schedule every 15 minutes: asks the Edge Function to send what is due. Does
 * nothing until the project's address is stored in the Vault as 'email_project_url'.
 */
create function public.email_kick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  secret text;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regnamespace('net') is null then
    return;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into base using 'email_project_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into secret using 'email_cron_secret';
  if base is null or secret is null then
    return;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 60000)'
    using rtrim(base, '/') || '/functions/v1/email-reminders', '{"action":"run"}'::jsonb,
          jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret);
end;
$$;

revoke execute on function
  public.email_valid_tz(text), public.my_email_settings(), public.save_email_settings(jsonb),
  public.email_content(public.email_settings, text, date, timestamptz), public.email_tz(public.email_settings),
  public.email_claim_batch(timestamptz, int), public.email_claim_test(uuid, timestamptz),
  public.email_mark_result(bigint, boolean, text, text, timestamptz), public.email_unsubscribe(uuid),
  public.email_cron_ok(text), public.email_kick()
from public, anon, authenticated;
grant execute on function public.my_email_settings(), public.save_email_settings(jsonb) to authenticated;
grant execute on function
  public.email_claim_batch(timestamptz, int), public.email_claim_test(uuid, timestamptz),
  public.email_mark_result(bigint, boolean, text, text, timestamptz), public.email_unsubscribe(uuid), public.email_cron_ok(text)
to service_role;

-- ---------- The schedule (only where Supabase provides pg_cron, pg_net and the Vault) ----------
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
  end if;
  -- A random secret the schedule sends and the Edge Function checks; it never leaves the database.
  if to_regclass('vault.secrets') is not null then
    if not exists (select 1 from vault.decrypted_secrets where name = 'email_cron_secret') then
      perform vault.create_secret(
        replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
        'email_cron_secret', 'Checked by the email-reminders Edge Function');
    end if;
  end if;
  if to_regnamespace('cron') is not null then
    perform cron.schedule('email-reminders', '*/15 * * * *', 'select public.email_kick()');
  end if;
end;
$$;
