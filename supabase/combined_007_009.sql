-- Combined 007 + 008 + 009 for the Supabase SQL Editor.
-- BEFORE running: take a backup and make sure no game is running.
-- STEP 0 (run first, separately, with YOUR new PIN of 10+ characters):
--   update public.app_config set value = encode(sha256(convert_to('YOUR-LONG-PIN','UTF8')),'hex') where key = 'admin_pin_sha256';

-- ===================== 007_security.sql =====================
-- Run after 001-006, when no game is running (players who joined before this
-- migration have no secret and can no longer answer).
--
-- 1. Teacher PIN: at least 10 characters, checked by the database. The app no
--    longer ships the PIN in its JavaScript (NEXT_PUBLIC_ADMIN_PIN is gone).
--    A 4-digit PIN could be guessed in minutes; 10+ characters cannot.
--    >>> Set your new PIN (pick at least 10 characters):
--        update public.app_config
--           set value = encode(sha256(convert_to('YOUR-LONG-PIN', 'UTF8')), 'hex')
--         where key = 'admin_pin_sha256';
--
-- 2. Player secret: every participant gets a random secret when joining. It is
--    returned only to that phone, and submit_answer()/my_answer() require it.
--    Before, participant ids were public (participants is readable for the
--    lobby), so anyone could answer on someone else's behalf.
--
-- 3. Joining goes through join_session(): checks the PIN, caps a session at
--    200 players, refuses sessions older than 24 hours. Direct inserts into
--    participants are no longer allowed.
--
-- 4. Questions of a quiz cannot be changed while that quiz is being played
--    (the running game would get out of step with the editor's new order).

-- ---------------------------------------------------------------------
-- 1. Teacher PIN length
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with h as (
    select coalesce(current_setting('request.headers', true)::json ->> 'x-admin-pin', '') as pin
  )
  select char_length(h.pin) >= 10
     and exists (
       select 1
         from public.app_config c
        where c.key = 'admin_pin_sha256'
          and c.value = encode(sha256(convert_to(h.pin, 'utf8')), 'hex')
     )
    from h;
$$;

-- ---------------------------------------------------------------------
-- 2. Player secrets (RLS on, no policies: unreadable by clients)
-- ---------------------------------------------------------------------
create table if not exists public.participant_secrets (
  participant_id uuid primary key references public.participants(id) on delete cascade,
  secret         uuid not null default gen_random_uuid()
);
alter table public.participant_secrets enable row level security;
revoke all on public.participant_secrets from anon, authenticated;

-- True when p_secret belongs to p_participant_id.
create or replace function public.participant_ok(p_participant_id uuid, p_secret uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.participant_secrets ps
     where ps.participant_id = p_participant_id and ps.secret = p_secret
  );
$$;
revoke execute on function public.participant_ok(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Joining
-- ---------------------------------------------------------------------
drop policy if exists participants_join on public.participants;

create or replace function public.join_session(p_pin text, p_nickname text)
returns table (participant_id uuid, session_id uuid, nickname text, secret uuid)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_sess   public.sessions%rowtype;
  v_name   text := regexp_replace(btrim(coalesce(p_nickname, '')), '\s+', ' ', 'g');
  v_id     uuid;
  v_secret uuid;
begin
  if char_length(v_name) not between 1 and 20 then raise exception 'invalid_nickname'; end if;

  -- Row lock: concurrent joins to one session queue up, so the cap holds.
  select * into v_sess from public.sessions s where s.pin_code = p_pin for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_sess.status = 'finished' then raise exception 'session_finished'; end if;
  if v_sess.created_at < now() - interval '24 hours' then raise exception 'session_expired'; end if;
  if (select count(*) from public.participants p where p.session_id = v_sess.id) >= 200 then
    raise exception 'session_full';
  end if;

  begin
    insert into public.participants (session_id, nickname) values (v_sess.id, v_name)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'nickname_taken';
  end;
  insert into public.participant_secrets (participant_id) values (v_id)
  returning secret into v_secret;

  return query select v_id, v_sess.id, v_name, v_secret;
end;
$$;
grant execute on function public.join_session(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- submit_answer / my_answer now require the player's secret
-- ---------------------------------------------------------------------
drop function if exists public.submit_answer(uuid, int);
drop function if exists public.my_answer(uuid, uuid);

create or replace function public.submit_answer(
  p_participant_id uuid,
  p_secret uuid,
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
  if p_selected_option_index is null or p_selected_option_index not between 0 and 3 then
    raise exception 'invalid_option';
  end if;
  if not public.participant_ok(p_participant_id, p_secret) then raise exception 'participant_not_found'; end if;

  select * into v_part from public.participants where id = p_participant_id for update;
  if not found then raise exception 'participant_not_found'; end if;

  select * into v_sess from public.sessions where id = v_part.session_id;
  if v_sess.status <> 'question_active' then raise exception 'question_not_active'; end if;

  select * into v_q from public.questions
   where quiz_id = v_sess.quiz_id and order_index = v_sess.current_question_index;
  if not found then raise exception 'question_not_found'; end if;

  v_elapsed := extract(epoch from (now() - v_sess.question_started_at));
  if v_elapsed > v_q.time_limit + 2 then raise exception 'time_is_up'; end if;  -- 2s network grace

  v_correct := (p_selected_option_index = v_q.correct_option_index);
  if v_correct then
    v_streak := v_part.streak + 1;
    v_points := round(500 + 500 * greatest(0, 1 - v_elapsed / v_q.time_limit))::int;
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
     set score = score + v_points,
         streak = v_streak,
         answered_question_index = v_sess.current_question_index
   where id = v_part.id;

  return query select v_correct, v_points, v_part.score + v_points, v_streak;
end;
$$;
grant execute on function public.submit_answer(uuid, uuid, int) to anon, authenticated;

create or replace function public.my_answer(p_participant_id uuid, p_secret uuid, p_question_id uuid)
returns table (selected_option_index int, is_correct boolean, points_earned int)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.selected_option_index,
    case when s.status = 'question_active' and q.order_index = s.current_question_index
         then null else a.is_correct end,
    case when s.status = 'question_active' and q.order_index = s.current_question_index
         then null else a.points_earned end
  from public.answers a
  join public.sessions  s on s.id = a.session_id
  join public.questions q on q.id = a.question_id
  where a.participant_id = p_participant_id
    and a.question_id = p_question_id
    and public.participant_ok(p_participant_id, p_secret);
$$;
grant execute on function public.my_answer(uuid, uuid, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. No question edits while the quiz is being played
--    "Being played" = a question or its result is on screen, started in the
--    last 6 hours (so an abandoned session does not lock the quiz forever).
-- ---------------------------------------------------------------------
create or replace function public.quiz_is_live(p_quiz_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.sessions s
     where s.quiz_id = p_quiz_id
       and s.status in ('question_active', 'question_result')
       and s.question_started_at > now() - interval '6 hours'
  );
$$;

create or replace function public.guard_live_questions()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op <> 'INSERT' and public.quiz_is_live(old.quiz_id) then raise exception 'quiz_is_live'; end if;
  if tg_op <> 'DELETE' and public.quiz_is_live(new.quiz_id) then raise exception 'quiz_is_live'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists questions_guard_live on public.questions;
create trigger questions_guard_live
  before insert or update or delete on public.questions
  for each row execute function public.guard_live_questions();

-- ===================== 008_question_types.sql =====================
-- Run after 007, when no game is running. New question types:
--   quiz         2-4 options, exactly one correct              (the classic)
--   true_false   2 options (True / False), one correct
--   multi        2-4 options, one or more correct; all-or-nothing scoring
--   poll         2-4 options, no correct answer, no points
--   type_answer  the player types the answer; `options` holds 1-4 accepted
--                answers (hidden from players until the result is shown)
--
-- questions.correct_option_index is replaced by correct_options int[]
-- (existing questions are converted), answers.selected_option_index by
-- selected_options int[] plus text_answer.

-- ---------------------------------------------------------------------
-- Questions
-- ---------------------------------------------------------------------
drop view if exists public.session_questions;

alter table public.questions add column if not exists question_type text not null default 'quiz';
alter table public.questions add column if not exists correct_options int[];
update public.questions set correct_options = array[correct_option_index] where correct_options is null;
alter table public.questions alter column correct_options set default '{}';
alter table public.questions alter column correct_options set not null;

alter table public.questions drop constraint if exists questions_options_is_4_array;
alter table public.questions drop constraint if exists questions_correct_index_range;
alter table public.questions drop column if exists correct_option_index;

-- Options/answers must fit the question type.
create or replace function public.question_shape_ok(p_type text, p_options jsonb, p_correct int[])
returns boolean
language plpgsql
immutable
as $$
declare
  n int;
  k int;
begin
  if p_options is null or jsonb_typeof(p_options) <> 'array' or p_correct is null then return false; end if;
  n := jsonb_array_length(p_options);
  k := cardinality(p_correct);
  if exists (select 1 from jsonb_array_elements(p_options) e where jsonb_typeof(e) <> 'string') then return false; end if;
  if exists (select 1 from unnest(p_correct) c where c is null or c < 0 or c >= n) then return false; end if;
  if k <> (select count(distinct c) from unnest(p_correct) c) then return false; end if;
  return case p_type
    when 'quiz'        then n between 2 and 4 and k = 1
    when 'true_false'  then n = 2 and k = 1
    when 'multi'       then n between 2 and 4 and k >= 1
    when 'poll'        then n between 2 and 4 and k = 0
    when 'type_answer' then n between 1 and 4 and k = 0
    else false
  end;
end;
$$;

alter table public.questions drop constraint if exists questions_shape;
alter table public.questions
  add constraint questions_shape check (public.question_shape_ok(question_type, options, correct_options));

-- ---------------------------------------------------------------------
-- Answers
-- ---------------------------------------------------------------------
alter table public.answers add column if not exists selected_options int[];
alter table public.answers add column if not exists text_answer text;
update public.answers set selected_options = array[selected_option_index] where selected_options is null;
alter table public.answers drop column if exists selected_option_index;
alter table public.answers alter column is_correct drop not null;  -- null = poll vote
alter table public.answers drop constraint if exists answers_text_answer_len;
alter table public.answers
  add constraint answers_text_answer_len check (text_answer is null or char_length(text_answer) <= 80);

-- ---------------------------------------------------------------------
-- Player-safe view (recreated: new columns)
--   options:         hidden for type_answer until the result (they ARE the answers)
--   correct_options: null until the result
-- ---------------------------------------------------------------------
create view public.session_questions
with (security_invoker = false) as
select
  s.id as session_id,
  q.id,
  q.quiz_id,
  q.question_text,
  q.question_type,
  case when q.question_type = 'type_answer' and not r.revealed then null else q.options end as options,
  q.time_limit,
  q.order_index,
  case when r.revealed then q.correct_options end as correct_options
from public.sessions s
join public.questions q on q.quiz_id = s.quiz_id
cross join lateral (
  select q.order_index < s.current_question_index
      or (q.order_index = s.current_question_index and s.status in ('question_result', 'finished'))
      or s.status = 'finished' as revealed
) r
where s.status <> 'waiting'
  and q.order_index <= s.current_question_index;

grant select on public.session_questions to anon, authenticated;

-- ---------------------------------------------------------------------
-- Grading
-- ---------------------------------------------------------------------

-- Typed answers are compared case-, space- and apostrophe-insensitively
-- (o‘zbek = o'zbek = O`ZBEK), ignoring a trailing . ! or ?
create or replace function public.normalize_answer(p text)
returns text
language sql
immutable
as $$
  select btrim(regexp_replace(regexp_replace(
           lower(translate(coalesce(p, ''), '‘’`ʻʼ´', repeat('''', 6))),
           '\s+', ' ', 'g'),
         '[.!?]+\s*$', ''));
$$;

-- Validates an answer for a question and scores it:
-- correct → 500 + up to 500 for speed; wrong → 0; poll → null / 0.
create or replace function public.grade_answer(
  p_q public.questions,
  p_options int[],
  p_text text,
  p_elapsed numeric
)
returns table (is_correct boolean, points int)
language plpgsql
stable
as $$
declare
  v_n       int := jsonb_array_length(p_q.options);
  v_sel     int[];
  v_correct boolean;
begin
  if p_q.question_type = 'type_answer' then
    if p_text is null or char_length(btrim(p_text)) not between 1 and 80 then raise exception 'invalid_answer'; end if;
    v_correct := exists (
      select 1 from jsonb_array_elements_text(p_q.options) o
       where public.normalize_answer(o) = public.normalize_answer(p_text)
    );
  else
    if p_options is null or cardinality(p_options) = 0 then raise exception 'invalid_option'; end if;
    select array_agg(distinct x order by x) into v_sel from unnest(p_options) x;
    if cardinality(v_sel) <> cardinality(p_options)
       or exists (select 1 from unnest(v_sel) x where x is null or x < 0 or x >= v_n) then
      raise exception 'invalid_option';
    end if;
    if p_q.question_type <> 'multi' and cardinality(v_sel) <> 1 then raise exception 'invalid_option'; end if;
    if p_q.question_type = 'poll' then
      return query select null::boolean, 0;
      return;
    end if;
    v_correct := v_sel = (select array_agg(x order by x) from unnest(p_q.correct_options) x);
  end if;

  return query select
    v_correct,
    case when v_correct then round(500 + 500 * greatest(0, 1 - p_elapsed / p_q.time_limit))::int else 0 end;
end;
$$;

-- ---------------------------------------------------------------------
-- submit_answer / my_answer with option lists and typed text
-- ---------------------------------------------------------------------
drop function if exists public.submit_answer(uuid, uuid, int);
drop function if exists public.my_answer(uuid, uuid, uuid);

create or replace function public.submit_answer(
  p_participant_id uuid,
  p_secret uuid,
  p_options int[] default null,
  p_text text default null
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
  v_grade    record;
  v_streak   int;
begin
  if not public.participant_ok(p_participant_id, p_secret) then raise exception 'participant_not_found'; end if;

  select * into v_part from public.participants where id = p_participant_id for update;
  if not found then raise exception 'participant_not_found'; end if;

  select * into v_sess from public.sessions where id = v_part.session_id;
  if v_sess.status <> 'question_active' then raise exception 'question_not_active'; end if;

  select * into v_q from public.questions
   where quiz_id = v_sess.quiz_id and order_index = v_sess.current_question_index;
  if not found then raise exception 'question_not_found'; end if;

  v_elapsed := extract(epoch from (now() - v_sess.question_started_at));
  if v_elapsed > v_q.time_limit + 2 then raise exception 'time_is_up'; end if;  -- 2s network grace

  select * into v_grade from public.grade_answer(v_q, p_options, p_text, v_elapsed);
  v_streak := case
    when v_grade.is_correct is null then v_part.streak   -- poll: streak untouched
    when v_grade.is_correct then v_part.streak + 1
    else 0
  end;

  begin
    insert into public.answers
      (session_id, participant_id, question_id, selected_options, text_answer, is_correct, points_earned)
    values (
      v_sess.id, v_part.id, v_q.id,
      case when v_q.question_type = 'type_answer' then null
           else (select array_agg(distinct x order by x) from unnest(p_options) x) end,
      case when v_q.question_type = 'type_answer' then btrim(p_text) end,
      v_grade.is_correct, v_grade.points
    );
  exception when unique_violation then
    raise exception 'already_answered';
  end;

  update public.participants
     set score = score + v_grade.points,
         streak = v_streak,
         answered_question_index = v_sess.current_question_index
   where id = v_part.id;

  return query select v_grade.is_correct, v_grade.points, v_part.score + v_grade.points, v_streak;
end;
$$;
grant execute on function public.submit_answer(uuid, uuid, int[], text) to anon, authenticated;

create or replace function public.my_answer(p_participant_id uuid, p_secret uuid, p_question_id uuid)
returns table (selected_options int[], text_answer text, is_correct boolean, points_earned int)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.selected_options,
    a.text_answer,
    case when s.status = 'question_active' and q.order_index = s.current_question_index
         then null else a.is_correct end,
    case when s.status = 'question_active' and q.order_index = s.current_question_index
         then null else a.points_earned end
  from public.answers a
  join public.sessions  s on s.id = a.session_id
  join public.questions q on q.id = a.question_id
  where a.participant_id = p_participant_id
    and a.question_id = p_question_id
    and public.participant_ok(p_participant_id, p_secret);
$$;
grant execute on function public.my_answer(uuid, uuid, uuid) to anon, authenticated;

-- ===================== 009_homework.sql =====================
-- Run after 008. Homework mode: the teacher assigns a quiz with a deadline;
-- each student plays it on their own phone, at their own pace, with no
-- projector. Every question still has its timer, kept by the server per player
-- (refreshing the page does not restart it).
--
-- sessions.mode = 'homework', sessions.closes_at = deadline. A homework session
-- stays in status 'waiting' while open (so session_questions shows nothing) and
-- becomes 'finished' when the teacher closes it. Players get one question at a
-- time from hw_next() and answer with the same submit_answer().

alter table public.sessions add column if not exists mode text not null default 'live';
alter table public.sessions add column if not exists closes_at timestamptz;
alter table public.sessions drop constraint if exists sessions_mode_valid;
alter table public.sessions
  add constraint sessions_mode_valid check (
    (mode = 'live' and closes_at is null) or (mode = 'homework' and closes_at is not null)
  );

alter table public.participants add column if not exists hw_index int not null default 0;
alter table public.participants add column if not exists hw_started_at timestamptz;
alter table public.participants add column if not exists finished_at timestamptz;

-- True while students can still work on a homework session.
create or replace function public.homework_open(s public.sessions)
returns boolean
language sql
stable
as $$
  select s.mode = 'homework' and s.status <> 'finished' and s.closes_at > now();
$$;

-- ---------------------------------------------------------------------
-- An open homework also locks its quiz's questions (see 007)
-- ---------------------------------------------------------------------
create or replace function public.quiz_is_live(p_quiz_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.sessions s
     where s.quiz_id = p_quiz_id
       and (
         (s.mode = 'live' and s.status in ('question_active', 'question_result')
          and s.question_started_at > now() - interval '6 hours')
         or public.homework_open(s)
       )
  );
$$;

-- ---------------------------------------------------------------------
-- Joining: homework sessions stay joinable until the deadline
-- ---------------------------------------------------------------------
create or replace function public.join_session(p_pin text, p_nickname text)
returns table (participant_id uuid, session_id uuid, nickname text, secret uuid)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_sess   public.sessions%rowtype;
  v_name   text := regexp_replace(btrim(coalesce(p_nickname, '')), '\s+', ' ', 'g');
  v_id     uuid;
  v_secret uuid;
begin
  if char_length(v_name) not between 1 and 20 then raise exception 'invalid_nickname'; end if;

  select * into v_sess from public.sessions s where s.pin_code = p_pin for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_sess.status = 'finished' then raise exception 'session_finished'; end if;
  if v_sess.mode = 'homework' then
    if not public.homework_open(v_sess) then raise exception 'session_finished'; end if;
  elsif v_sess.created_at < now() - interval '24 hours' then
    raise exception 'session_expired';
  end if;
  if (select count(*) from public.participants p where p.session_id = v_sess.id) >= 200 then
    raise exception 'session_full';
  end if;

  begin
    insert into public.participants (session_id, nickname) values (v_sess.id, v_name)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'nickname_taken';
  end;
  insert into public.participant_secrets (participant_id) values (v_id)
  returning secret into v_secret;

  return query select v_id, v_sess.id, v_name, v_secret;
end;
$$;

-- Live-only: the teacher's "start question" makes no sense for homework.
create or replace function public.start_question(p_session_id uuid, p_index int)
returns public.sessions
language plpgsql
security definer
set search_path = public
as $$
declare s public.sessions;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.sessions
     set status = 'question_active',
         current_question_index = p_index,
         question_started_at = now()
   where id = p_session_id and mode = 'live'
  returning * into s;
  if not found then raise exception 'session_not_found'; end if;
  return s;
end;
$$;

-- ---------------------------------------------------------------------
-- hw_next(): the player's current homework question (starting its timer)
--   done   = no more questions for this player (finished or closed)
--   closed = the teacher closed it / the deadline passed
-- A question whose time ran out without an answer is skipped (0 points).
-- p_start = false only peeks: it reports progress without starting a timer
-- (question fields are null unless a question is already running).
-- ---------------------------------------------------------------------
create or replace function public.hw_next(p_participant_id uuid, p_secret uuid, p_start boolean default true)
returns table (
  done boolean,
  closed boolean,
  idx int,
  total int,
  question_id uuid,
  question_type text,
  question_text text,
  options jsonb,
  image_url text,
  time_limit int,
  started_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_part  public.participants%rowtype;
  v_sess  public.sessions%rowtype;
  v_q     public.questions%rowtype;
  v_total int;
begin
  if not public.participant_ok(p_participant_id, p_secret) then raise exception 'participant_not_found'; end if;
  select * into v_part from public.participants p where p.id = p_participant_id for update;
  select * into v_sess from public.sessions s where s.id = v_part.session_id;
  if v_sess.mode <> 'homework' then raise exception 'not_homework'; end if;
  select count(*) into v_total from public.questions q where q.quiz_id = v_sess.quiz_id;

  loop
    if v_part.hw_index >= v_total then
      if v_part.finished_at is null then
        update public.participants p set finished_at = now() where p.id = v_part.id;
      end if;
      return query select true, not public.homework_open(v_sess), v_total, v_total,
        null::uuid, null::text, null::text, null::jsonb, null::text, null::int, null::timestamptz;
      return;
    end if;
    if not public.homework_open(v_sess) then
      return query select true, true, v_part.hw_index, v_total,
        null::uuid, null::text, null::text, null::jsonb, null::text, null::int, null::timestamptz;
      return;
    end if;

    select * into v_q from public.questions q
     where q.quiz_id = v_sess.quiz_id and q.order_index = v_part.hw_index;

    if v_part.hw_started_at is null then
      if not p_start then
        return query select false, false, v_part.hw_index, v_total,
          null::uuid, null::text, null::text, null::jsonb, null::text, null::int, null::timestamptz;
        return;
      end if;
      update public.participants p set hw_started_at = now() where p.id = v_part.id
      returning * into v_part;
      exit;
    elsif now() > v_part.hw_started_at + make_interval(secs => v_q.time_limit + 2) then
      -- Time ran out without an answer: move on.
      update public.participants p
         set hw_index = p.hw_index + 1, hw_started_at = null, streak = 0
       where p.id = v_part.id
      returning * into v_part;
    else
      exit;  -- still running (page reloaded): same question, same clock
    end if;
  end loop;

  return query select
    false, false, v_part.hw_index, v_total,
    v_q.id, v_q.question_type, v_q.question_text,
    case when v_q.question_type = 'type_answer' then null else v_q.options end,
    v_q.image_url, v_q.time_limit, v_part.hw_started_at;
end;
$$;
grant execute on function public.hw_next(uuid, uuid, boolean) to anon, authenticated;

-- ---------------------------------------------------------------------
-- submit_answer(): live as before; homework uses the player's own question/clock
-- ---------------------------------------------------------------------
create or replace function public.submit_answer(
  p_participant_id uuid,
  p_secret uuid,
  p_options int[] default null,
  p_text text default null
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
  v_index    int;
  v_started  timestamptz;
  v_elapsed  numeric;
  v_grade    record;
  v_streak   int;
  v_total    int;
begin
  if not public.participant_ok(p_participant_id, p_secret) then raise exception 'participant_not_found'; end if;

  select * into v_part from public.participants where id = p_participant_id for update;
  if not found then raise exception 'participant_not_found'; end if;

  select * into v_sess from public.sessions where id = v_part.session_id;
  if v_sess.mode = 'homework' then
    if not public.homework_open(v_sess) then raise exception 'session_finished'; end if;
    if v_part.hw_started_at is null then raise exception 'question_not_active'; end if;
    v_index := v_part.hw_index;
    v_started := v_part.hw_started_at;
  else
    if v_sess.status <> 'question_active' then raise exception 'question_not_active'; end if;
    v_index := v_sess.current_question_index;
    v_started := v_sess.question_started_at;
  end if;

  select * into v_q from public.questions where quiz_id = v_sess.quiz_id and order_index = v_index;
  if not found then raise exception 'question_not_found'; end if;

  v_elapsed := extract(epoch from (now() - v_started));
  if v_elapsed > v_q.time_limit + 2 then raise exception 'time_is_up'; end if;  -- 2s network grace

  select * into v_grade from public.grade_answer(v_q, p_options, p_text, v_elapsed);
  v_streak := case
    when v_grade.is_correct is null then v_part.streak   -- poll: streak untouched
    when v_grade.is_correct then v_part.streak + 1
    else 0
  end;

  begin
    insert into public.answers
      (session_id, participant_id, question_id, selected_options, text_answer, is_correct, points_earned)
    values (
      v_sess.id, v_part.id, v_q.id,
      case when v_q.question_type = 'type_answer' then null
           else (select array_agg(distinct x order by x) from unnest(p_options) x) end,
      case when v_q.question_type = 'type_answer' then btrim(p_text) end,
      v_grade.is_correct, v_grade.points
    );
  exception when unique_violation then
    raise exception 'already_answered';
  end;

  if v_sess.mode = 'homework' then
    select count(*) into v_total from public.questions where quiz_id = v_sess.quiz_id;
    update public.participants
       set score = score + v_grade.points,
           streak = v_streak,
           answered_question_index = v_index,
           hw_index = v_index + 1,
           hw_started_at = null,
           finished_at = case when v_index + 1 >= v_total then now() end
     where id = v_part.id;
  else
    update public.participants
       set score = score + v_grade.points,
           streak = v_streak,
           answered_question_index = v_index
     where id = v_part.id;
  end if;

  return query select v_grade.is_correct, v_grade.points, v_part.score + v_grade.points, v_streak;
end;
$$;

-- my_answer() from 008 already reveals the result as soon as the question is
-- not the live one on screen, which for homework means right after answering.

