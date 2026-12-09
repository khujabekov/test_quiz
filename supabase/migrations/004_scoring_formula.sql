-- Run after 001-003. Aligns server-side scoring with the spec:
--   points = correct ? round(500 + 500 * remaining/total) : 0     (max 1000)
-- The streak counter is still tracked on participants but no longer adds bonus points.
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
     set score = score + v_points, streak = v_streak
   where id = v_part.id;

  return query select v_correct, v_points, v_part.score + v_points, v_streak;
end;
$$;
