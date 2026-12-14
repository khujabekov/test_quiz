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
