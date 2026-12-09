-- Server-clock helpers for the host screen (run after 001/002).

-- Lets clients measure their clock offset so the countdown matches the server.
create or replace function public.server_now()
returns timestamptz language sql stable as $$ select now(); $$;

-- Starts a question using the SERVER clock, so scoring (submit_answer) and the
-- host's countdown share one time source. Teacher PIN required.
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
   where id = p_session_id
  returning * into s;
  return s;
end;
$$;

grant execute on function public.server_now(), public.start_question(uuid, int) to anon, authenticated;
