-- Security rules from 001-007. Runs as the Postgres owner, switching to the
-- `anon` role (what browsers use) with or without the teacher PIN header.

-- Teacher PIN -----------------------------------------------------------------
select t_as_teacher(false);
select set_config('request.headers', '{"x-admin-pin":"1234"}', false);
select t_assert(not public.is_admin(), 'the seeded 4-digit PIN is refused (too short)');

update public.app_config
   set value = encode(sha256(convert_to('correct-horse-battery', 'UTF8')), 'hex')
 where key = 'admin_pin_sha256';
select t_as_teacher(true);
select t_assert(public.is_admin(), 'a long PIN that matches the hash is accepted');
select set_config('request.headers', '{"x-admin-pin":"wrong-horse-battery"}', false);
select t_assert(not public.is_admin(), 'a wrong long PIN is refused');

-- Fixtures (as the teacher) ------------------------------------------------------
select t_as_teacher(true);
set role anon;
insert into public.quizzes (id, title) values ('00000000-0000-0000-0000-00000000a001', 'Security quiz');
insert into public.questions (quiz_id, question_text, options, correct_options, time_limit, order_index)
values
  ('00000000-0000-0000-0000-00000000a001', 'Q1', '["a","b","c","d"]', '{1}', 20, 0),
  ('00000000-0000-0000-0000-00000000a001', 'Q2', '["a","b","c","d"]', '{2}', 20, 1);
insert into public.sessions (id, quiz_id, pin_code)
values ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000a001', '111111');
reset role;

-- Visitors cannot write teacher tables ----------------------------------------
select t_as_teacher(false);
set role anon;
select t_expect_error($$insert into public.quizzes (title) values ('x')$$, 'row-level security');
select t_assert((select count(*) from public.questions) = 0, 'visitors cannot read questions (answers)');
select t_assert((select count(*) from public.answers) = 0, 'visitors cannot read answers');
select t_expect_error($$select * from public.participant_secrets$$, 'permission denied');
select t_expect_error(
  $$insert into public.participants (session_id, nickname) values ('00000000-0000-0000-0000-00000000b001', 'direct')$$,
  'row-level security');
reset role;

-- Joining ------------------------------------------------------------------------
select t_as_teacher(false);
set role anon;
create temp table j1 as select * from public.join_session('111111', '  Ali   Vali ');
create temp table j2 as select * from public.join_session('111111', 'Bob');
select t_assert((select nickname from j1) = 'Ali Vali', 'nickname is trimmed and spaces collapsed');
select t_assert((select secret from j1) is not null, 'join returns a secret');
select t_expect_error($$select public.join_session('111111', 'ali vali')$$, 'nickname_taken');
select t_expect_error($$select public.join_session('999999', 'Zed')$$, 'session_not_found');
select t_expect_error($$select public.join_session('111111', '   ')$$, 'invalid_nickname');
select t_expect_error($$select public.join_session('111111', repeat('x', 21))$$, 'invalid_nickname');
reset role;

-- Answering needs the right secret -------------------------------------------------
select t_as_teacher(true);
set role anon;
select public.start_question('00000000-0000-0000-0000-00000000b001', 0);
reset role;

select t_as_teacher(false);
set role anon;
-- Correct answer hidden while the question is live
select t_assert(
  (select correct_options from public.session_questions
    where session_id = '00000000-0000-0000-0000-00000000b001' and order_index = 0) is null,
  'correct answer is hidden during the question');
-- Bob tries to answer as Ali with his own secret
select t_expect_error(
  format('select public.submit_answer(%L, %L, array[0])', (select participant_id from j1), (select secret from j2)),
  'participant_not_found');
select public.submit_answer((select participant_id from j1), (select secret from j1), array[1]);
select t_assert((select count(*) from public.my_answer((select participant_id from j1), (select secret from j2),
  (select id from public.session_questions where session_id = '00000000-0000-0000-0000-00000000b001' and order_index = 0))) = 0,
  'my_answer with a wrong secret returns nothing (after answering)');
select t_expect_error(
  format('select public.submit_answer(%L, %L, array[1])', (select participant_id from j1), (select secret from j1)),
  'already_answered');
select t_assert(
  (select is_correct is null from public.my_answer((select participant_id from j1), (select secret from j1),
    (select id from public.session_questions where session_id = '00000000-0000-0000-0000-00000000b001' and order_index = 0))),
  'correctness stays hidden while the question is live');
reset role;

-- No question edits while the quiz is on screen --------------------------------
select t_as_teacher(true);
set role anon;
select t_expect_error(
  $$update public.questions set question_text = 'changed' where quiz_id = '00000000-0000-0000-0000-00000000a001'$$,
  'quiz_is_live');
update public.sessions set status = 'finished' where id = '00000000-0000-0000-0000-00000000b001';
update public.questions set question_text = 'changed after the game'
 where quiz_id = '00000000-0000-0000-0000-00000000a001' and order_index = 1;
reset role;

-- Finished sessions cannot be joined; full sessions neither ------------------------
select t_as_teacher(false);
set role anon;
select t_expect_error($$select public.join_session('111111', 'Late')$$, 'session_finished');
reset role;

insert into public.sessions (id, quiz_id, pin_code)
values ('00000000-0000-0000-0000-00000000b002', '00000000-0000-0000-0000-00000000a001', '222222');
insert into public.participants (session_id, nickname)
select '00000000-0000-0000-0000-00000000b002', 'p' || g from generate_series(1, 200) g;
set role anon;
select t_expect_error($$select public.join_session('222222', 'One too many')$$, 'session_full');
reset role;

insert into public.sessions (id, quiz_id, pin_code, created_at)
values ('00000000-0000-0000-0000-00000000b003', '00000000-0000-0000-0000-00000000a001', '333333', now() - interval '25 hours');
set role anon;
select t_expect_error($$select public.join_session('333333', 'Old')$$, 'session_expired');
reset role;

-- Visitors cannot change scores or kick players ------------------------------------
select t_as_teacher(false);
set role anon;
update public.participants set score = 99999;
delete from public.participants;
reset role;
select t_assert((select max(score) from public.participants) < 99999, 'visitors cannot change scores');
select t_assert((select count(*) from public.participants) >= 202, 'visitors cannot kick players');
