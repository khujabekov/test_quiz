-- =====================================================================
-- Classroom Quiz (Kahoot-style) — initial schema
-- Run this whole file in Supabase Dashboard → SQL Editor → New query.
--
-- AFTER running, change the teacher PIN (see "TEACHER PIN" below).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Enum + tables
-- ---------------------------------------------------------------------
create type public.session_status as enum
  ('waiting', 'question_active', 'question_result', 'finished');

create table public.quizzes (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  created_at  timestamptz not null default now()
);

create table public.questions (
  id                   uuid primary key default gen_random_uuid(),
  quiz_id              uuid not null references public.quizzes(id) on delete cascade,
  question_text        text not null,
  options              jsonb not null,
  correct_option_index int  not null,
  time_limit           int  not null default 20,
  order_index          int  not null,
  constraint questions_options_is_4_array
    check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  constraint questions_correct_index_range
    check (correct_option_index between 0 and 3),
  constraint questions_time_limit_range
    check (time_limit between 5 and 300),
  constraint questions_unique_order unique (quiz_id, order_index) deferrable initially deferred
);

-- Random 6-digit PIN that is not used by any unfinished session.
create or replace function public.generate_session_pin()
returns varchar
language plpgsql
as $$
declare
  candidate varchar(6);
begin
  loop
    candidate := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.sessions where pin_code = candidate);
  end loop;
  return candidate;
end;
$$;

create table public.sessions (
  id                     uuid primary key default gen_random_uuid(),
  quiz_id                uuid not null references public.quizzes(id) on delete cascade,
  pin_code               varchar(6) not null unique default public.generate_session_pin(),
  status                 public.session_status not null default 'waiting',
  current_question_index int not null default 0,
  question_started_at    timestamptz,
  created_at             timestamptz not null default now()
);

create table public.participants (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  nickname   text not null check (char_length(btrim(nickname)) between 1 and 20),
  score      int not null default 0,
  streak     int not null default 0,
  joined_at  timestamptz not null default now()
);
create unique index participants_unique_nickname
  on public.participants (session_id, lower(btrim(nickname)));

create table public.answers (
  id                    uuid primary key default gen_random_uuid(),
  session_id            uuid not null references public.sessions(id) on delete cascade,
  participant_id        uuid not null references public.participants(id) on delete cascade,
  question_id           uuid not null references public.questions(id) on delete cascade,
  selected_option_index int  not null check (selected_option_index between 0 and 3),
  is_correct            boolean not null,
  points_earned         int not null default 0,
  answered_at           timestamptz not null default now(),
  constraint answers_one_per_question unique (participant_id, question_id)
);

create index on public.questions (quiz_id, order_index);
create index on public.participants (session_id);
create index on public.answers (session_id, question_id);

-- ---------------------------------------------------------------------
-- 2. TEACHER PIN
--
-- The browser sends the teacher PIN in an `x-admin-pin` request header
-- (see lib/supabase.ts → createAdminClient). Postgres compares its SHA-256
-- to the hash below, so quiz creation is enforced by the database, not only
-- by the UI. `app_config` has RLS on and no policies → unreadable by clients.
--
-- >>> Replace 1234 with the same value as NEXT_PUBLIC_ADMIN_PIN:
--     update public.app_config
--        set value = encode(sha256('YOUR_PIN'::bytea), 'hex')
--      where key = 'admin_pin_sha256';
-- ---------------------------------------------------------------------
create table public.app_config (
  key   text primary key,
  value text not null
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

insert into public.app_config (key, value)
values ('admin_pin_sha256', encode(sha256('1234'::bytea), 'hex'))
on conflict (key) do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_config c
    where c.key = 'admin_pin_sha256'
      and c.value = encode(
        sha256(convert_to(
          coalesce(current_setting('request.headers', true)::json ->> 'x-admin-pin', ''),
          'utf8')),
        'hex')
  );
$$;

-- Lets the login screen verify a PIN against the database.
create or replace function public.check_admin()
returns boolean
language sql
stable
as $$ select public.is_admin(); $$;

grant execute on function public.is_admin(), public.check_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------
alter table public.quizzes      enable row level security;
alter table public.questions    enable row level security;
alter table public.sessions     enable row level security;
alter table public.participants enable row level security;
alter table public.answers      enable row level security;

-- quizzes: teacher only (players never need the quiz row)
create policy quizzes_admin_all on public.quizzes
  for all using (public.is_admin()) with check (public.is_admin());

-- questions: teacher only. Players read the `session_questions` view below,
-- which hides correct_option_index until the result is revealed.
create policy questions_admin_all on public.questions
  for all using (public.is_admin()) with check (public.is_admin());

-- sessions: anyone can read (join by PIN + realtime); only teacher writes
create policy sessions_read on public.sessions
  for select using (true);
create policy sessions_admin_write on public.sessions
  for all using (public.is_admin()) with check (public.is_admin());

-- participants: anyone can read and join an unfinished session;
-- score/streak are changed only by submit_answer(); only teacher can edit/kick
create policy participants_read on public.participants
  for select using (true);
create policy participants_join on public.participants
  for insert with check (
    score = 0 and streak = 0
    and exists (
      select 1 from public.sessions s
      where s.id = session_id and s.status <> 'finished'
    )
  );
create policy participants_admin_update on public.participants
  for update using (public.is_admin()) with check (public.is_admin());
create policy participants_admin_delete on public.participants
  for delete using (public.is_admin());

-- answers: anyone can read (live answer counts); NO direct insert — answers
-- go through submit_answer() so correctness/points can't be forged.
create policy answers_read on public.answers
  for select using (true);
create policy answers_admin_delete on public.answers
  for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. Player-safe view of questions
--    One row per (session, question) up to the current question.
--    correct_option_index is NULL until the result is shown.
-- ---------------------------------------------------------------------
create view public.session_questions
with (security_invoker = false) as
select
  s.id as session_id,
  q.id,
  q.quiz_id,
  q.question_text,
  q.options,
  q.time_limit,
  q.order_index,
  case
    when q.order_index < s.current_question_index
      or (q.order_index = s.current_question_index
          and s.status in ('question_result', 'finished'))
      or s.status = 'finished'
    then q.correct_option_index
  end as correct_option_index
from public.sessions s
join public.questions q on q.quiz_id = s.quiz_id
where s.status <> 'waiting'
  and q.order_index <= s.current_question_index;

grant select on public.session_questions to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. submit_answer(): server-side scoring
--    Correct: 500 + up to 500 for speed, + 100 per streak step (max 500).
-- ---------------------------------------------------------------------
create or replace function public.submit_answer(
  p_participant_id uuid,
  p_selected_option_index int
)
returns table (is_correct boolean, points_earned int, new_score int, new_streak int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_part     public.participants%rowtype;
  v_sess     public.sessions%rowtype;
  v_q        public.questions%rowtype;
  v_elapsed  numeric;
  v_correct  boolean;
  v_points   int := 0;
  v_streak   int;
begin
  select * into v_part from public.participants where id = p_participant_id for update;
  if not found then raise exception 'participant_not_found'; end if;

  select * into v_sess from public.sessions where id = v_part.session_id;
  if v_sess.status <> 'question_active' then raise exception 'question_not_active'; end if;

  select * into v_q from public.questions
   where quiz_id = v_sess.quiz_id and order_index = v_sess.current_question_index;
  if not found then raise exception 'question_not_found'; end if;

  v_elapsed := extract(epoch from (now() - v_sess.question_started_at));
  if v_elapsed > v_q.time_limit + 2 then raise exception 'time_is_up'; end if;  -- 2s grace

  v_correct := (p_selected_option_index = v_q.correct_option_index);
  if v_correct then
    v_streak := v_part.streak + 1;
    v_points := 500
      + round(500 * greatest(0, 1 - v_elapsed / v_q.time_limit))::int
      + 100 * least(v_part.streak, 5);
  else
    v_streak := 0;
  end if;

  begin
    insert into public.answers
      (session_id, participant_id, question_id, selected_option_index, is_correct, points_earned)
    values
      (v_sess.id, v_part.id, v_q.id, p_selected_option_index, v_correct, v_points);
  exception when unique_violation then
    raise exception 'already_answered';
  end;

  update public.participants
     set score = score + v_points, streak = v_streak
   where id = v_part.id;

  return query select v_correct, v_points, v_part.score + v_points, v_streak;
end;
$$;

grant execute on function public.submit_answer(uuid, int) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Realtime
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table
  public.sessions, public.participants, public.answers;
