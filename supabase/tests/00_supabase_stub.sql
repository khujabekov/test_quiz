-- Minimal stand-in for what a Supabase project already has, so the migrations
-- can run on a plain Postgres (local Docker or the CI service container).
-- NOT for a real Supabase project.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;

create publication supabase_realtime;

-- Test helpers ---------------------------------------------------------------

-- Fails the test run unless `sql` raises an error whose message contains `expected`.
create or replace function public.t_expect_error(sql text, expected text)
returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if position(expected in sqlerrm) = 0 then
      raise exception 'expected error "%" but got "%" for: %', expected, sqlerrm, sql;
    end if;
    return;
  end;
  raise exception 'expected error "%" but statement succeeded: %', expected, sql;
end $$;

create or replace function public.t_assert(ok boolean, label text)
returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'assertion failed: %', label; end if;
end $$;

-- Acts as a teacher (true) or a plain visitor (false) for the next statements.
create or replace function public.t_as_teacher(on_ boolean)
returns void language sql as $$
  select set_config('request.headers',
    case when on_ then '{"x-admin-pin":"correct-horse-battery"}' else '{}' end, false);
$$;

grant execute on all functions in schema public to anon, authenticated;
