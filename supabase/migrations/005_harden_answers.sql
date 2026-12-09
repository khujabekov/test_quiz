-- Run after 001-004. Production hardening.
--
-- Problem fixed: `answers` was readable (and broadcast over Realtime) by every
-- client, so a student could watch other players' `is_correct` flags and work
-- out the right option during a live question.
--
-- After this migration:
--   * answers: only the teacher (x-admin-pin) can read them
--   * players read their OWN answer through my_answer(), which withholds
--     is_correct/points until the question is no longer active
--   * the host learns "who has answered" from participants.answered_question_index
--     (Realtime-friendly, reveals nothing about correctness)

alter table public.participants
  add column if not exists answered_question_index int not null default -1;

drop policy if exists participants_join on public.participants;
create policy participants_join on public.participants
  for insert with check (
    score = 0 and streak = 0 and answered_question_index = -1
    and exists (
      select 1 from public.sessions s
      where s.id = session_id and s.status <> 'finished'
    )
  );

drop policy if exists answers_read on public.answers;
create policy answers_admin_read on public.answers
  for select using (public.is_admin());

create or replace function public.my_answer(p_participant_id uuid, p_question_id uuid)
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
  where a.participant_id = p_participant_id and a.question_id = p_question_id;
$$;

grant execute on function public.my_answer(uuid, uuid) to anon, authenticated;

-- submit_answer: same scoring as 004, plus marks the participant as answered.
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
  if p_selected_option_index is null or p_selected_option_index not between 0 and 3 then
    raise exception 'invalid_option';
  end if;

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
