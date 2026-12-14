-- Homework mode (009): own pace, server-side timer per player, deadline.

select t_as_teacher(true);
set role anon;
insert into public.quizzes (id, title) values ('00000000-0000-0000-0000-00000000e001', 'Homework quiz');
insert into public.questions (quiz_id, question_type, question_text, options, correct_options, time_limit, order_index) values
  ('00000000-0000-0000-0000-00000000e001', 'quiz',        'H1', '["a","b"]',  '{0}', 20, 0),
  ('00000000-0000-0000-0000-00000000e001', 'type_answer', 'H2', '["Kesh"]',   '{}',  20, 1),
  ('00000000-0000-0000-0000-00000000e001', 'quiz',        'H3', '["a","b"]',  '{1}', 20, 2);
select t_expect_error($$insert into public.sessions (quiz_id, mode) values ('00000000-0000-0000-0000-00000000e001', 'homework')$$,
  'sessions_mode_valid');  -- homework needs a deadline
insert into public.sessions (id, quiz_id, pin_code, mode, closes_at)
values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000e001', '555555', 'homework', now() + interval '2 days');
-- The teacher cannot "start" a homework question
select t_expect_error($$select public.start_question('00000000-0000-0000-0000-00000000f001', 0)$$, 'session_not_found');
-- An open homework locks the quiz
select t_expect_error($$update public.questions set question_text = 'x' where quiz_id = '00000000-0000-0000-0000-00000000e001'$$,
  'quiz_is_live');
reset role;

select t_as_teacher(false);
set role anon;
create temp table h1 as select * from public.join_session('555555', 'Hana');
create temp table h2 as select * from public.join_session('555555', 'Ivo');

-- Nothing leaks through the live view
select t_assert((select count(*) from public.session_questions where session_id = '00000000-0000-0000-0000-00000000f001') = 0,
  'homework questions are not in session_questions');

-- Peeking does not start the clock
select t_assert(
  (select not done and idx = 0 and total = 3 and question_id is null
     from public.hw_next((select participant_id from h1), (select secret from h1), false)),
  'peek reports progress without serving a question');
reset role;
select t_assert((select hw_started_at is null from public.participants where id = (select participant_id from h1)),
  'peek does not start the timer');
set role anon;

-- Hana: first question, timer starts, a reload gives the same clock
create temp table n1 as select * from public.hw_next((select participant_id from h1), (select secret from h1));
select t_assert((select not done and idx = 0 and total = 3 and question_text = 'H1' and started_at is not null from n1),
  'hw_next serves question 1 and starts its timer');
-- (The whole file runs in one transaction, so now() is fixed: age the clock by
-- hand, then check a reload keeps it instead of restarting at now().)
reset role;
update public.participants set hw_started_at = hw_started_at - interval '5 seconds' where id = (select participant_id from h1);
set role anon;
select t_assert(
  (select started_at from public.hw_next((select participant_id from h1), (select secret from h1)))
    = (select started_at from n1) - interval '5 seconds',
  'reloading does not restart the timer');
select t_expect_error(
  format('select public.hw_next(%L, %L)', (select participant_id from h1), (select secret from h2)),
  'participant_not_found');

select t_assert(
  (select is_correct from public.submit_answer((select participant_id from h1), (select secret from h1), array[0])),
  'homework answer is graded');
select t_assert(
  (select is_correct from public.my_answer((select participant_id from h1), (select secret from h1), (select question_id from n1))),
  'result is visible right after answering');

-- Second question: typed answer with options hidden
create temp table n2 as select * from public.hw_next((select participant_id from h1), (select secret from h1));
select t_assert((select idx = 1 and question_type = 'type_answer' and options is null from n2),
  'next question served; typed answers hidden');
reset role;

-- Time runs out on question 2 → hw_next skips to question 3
update public.participants set hw_started_at = now() - interval '1 hour' where id = (select participant_id from h1);
set role anon;
select t_expect_error(
  format('select public.submit_answer(%L, %L, null, %L)', (select participant_id from h1), (select secret from h1), 'Kesh'),
  'time_is_up');
select t_assert(
  (select idx = 2 and question_text = 'H3' from public.hw_next((select participant_id from h1), (select secret from h1))),
  'a timed-out question is skipped');
select public.submit_answer((select participant_id from h1), (select secret from h1), array[1]);
select t_assert(
  (select done and not closed from public.hw_next((select participant_id from h1), (select secret from h1))),
  'all questions done');
reset role;
select t_assert(
  (select finished_at is not null and score > 0 and hw_index = 3 from public.participants where id = (select participant_id from h1)),
  'Hana finished with points');

-- Ivo is mid-way when the teacher closes the homework
set role anon;
select public.hw_next((select participant_id from h2), (select secret from h2));
reset role;
select t_as_teacher(true);
set role anon;
update public.sessions set status = 'finished' where id = '00000000-0000-0000-0000-00000000f001';
reset role;
select t_as_teacher(false);
set role anon;
select t_expect_error(
  format('select public.submit_answer(%L, %L, array[0])', (select participant_id from h2), (select secret from h2)),
  'session_finished');
select t_assert(
  (select done and closed from public.hw_next((select participant_id from h2), (select secret from h2))),
  'closed homework reports closed');
select t_expect_error($$select public.join_session('555555', 'Late')$$, 'session_finished');
reset role;

-- Deadline in the past: closed without the teacher doing anything
insert into public.sessions (id, quiz_id, pin_code, mode, closes_at)
values ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-00000000e001', '666666', 'homework', now() - interval '1 minute');
set role anon;
select t_expect_error($$select public.join_session('666666', 'Late')$$, 'session_finished');
reset role;

-- Homework can stay open longer than a day (live sessions expire after 24h)
insert into public.sessions (id, quiz_id, pin_code, mode, closes_at, created_at)
values ('00000000-0000-0000-0000-00000000f003', '00000000-0000-0000-0000-00000000e001', '777777', 'homework',
        now() + interval '1 day', now() - interval '3 days');
set role anon;
select t_assert((select nickname = 'Week-long' from public.join_session('777777', 'Week-long')), 'multi-day homework is joinable');
reset role;
