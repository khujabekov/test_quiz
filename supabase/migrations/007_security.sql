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
