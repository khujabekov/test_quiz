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
