-- Question types (008): shape rules, grading, the player-safe view.

select t_as_teacher(true);
set role anon;
insert into public.quizzes (id, title) values ('00000000-0000-0000-0000-00000000c001', 'Types quiz');

-- Shape rules ---------------------------------------------------------------
select t_expect_error($$insert into public.questions (quiz_id, question_type, question_text, options, correct_options, order_index)
  values ('00000000-0000-0000-0000-00000000c001', 'quiz', 'x', '["a","b"]', '{}', 90)$$, 'questions_shape');
select t_expect_error($$insert into public.questions (quiz_id, question_type, question_text, options, correct_options, order_index)
  values ('00000000-0000-0000-0000-00000000c001', 'true_false', 'x', '["a","b","c"]', '{0}', 90)$$, 'questions_shape');
select t_expect_error($$insert into public.questions (quiz_id, question_type, question_text, options, correct_options, order_index)
  values ('00000000-0000-0000-0000-00000000c001', 'poll', 'x', '["a","b"]', '{0}', 90)$$, 'questions_shape');
select t_expect_error($$insert into public.questions (quiz_id, question_type, question_text, options, correct_options, order_index)
  values ('00000000-0000-0000-0000-00000000c001', 'multi', 'x', '["a","b"]', '{0,2}', 90)$$, 'questions_shape');
select t_expect_error($$insert into public.questions (quiz_id, question_type, question_text, options, correct_options, order_index)
  values ('00000000-0000-0000-0000-00000000c001', 'essay', 'x', '["a"]', '{}', 90)$$, 'questions_shape');

insert into public.questions (quiz_id, question_type, question_text, options, correct_options, time_limit, order_index) values
  ('00000000-0000-0000-0000-00000000c001', 'quiz',        '3 options',   '["a","b","c"]',            '{2}',   20, 0),
  ('00000000-0000-0000-0000-00000000c001', 'true_false',  'Sky is blue', '["True","False"]',         '{0}',   20, 1),
  ('00000000-0000-0000-0000-00000000c001', 'multi',       'Primes',      '["2","4","5","9"]',        '{0,2}', 20, 2),
  ('00000000-0000-0000-0000-00000000c001', 'poll',        'Favourite',   '["Maths","Art"]',          '{}',    20, 3),
  ('00000000-0000-0000-0000-00000000c001', 'type_answer', 'Capital',     '["Toshkent","Tashkent"]',  '{}',    20, 4);
insert into public.sessions (id, quiz_id, pin_code)
values ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000c001', '444444');
reset role;

select t_as_teacher(false);
set role anon;
create temp table p1 as select * from public.join_session('444444', 'Ann');
create temp table p2 as select * from public.join_session('444444', 'Ben');
reset role;

-- Helper: start question i as the teacher.
create or replace function pg_temp.start_q(i int) returns void language sql as $$
  select t_as_teacher(true);
  select public.start_question('00000000-0000-0000-0000-00000000d001', i);
  select t_as_teacher(false);
$$;
create or replace function pg_temp.answer(who text, opts int[], txt text default null)
returns table (is_correct boolean, points_earned int, new_score int, new_streak int)
language plpgsql as $$
begin
  if who = 'Ann' then
    return query select * from public.submit_answer((select participant_id from p1), (select secret from p1), opts, txt);
  else
    return query select * from public.submit_answer((select participant_id from p2), (select secret from p2), opts, txt);
  end if;
end $$;

-- quiz with 3 options -----------------------------------------------------------
set role anon;
select pg_temp.start_q(0);
select t_expect_error($$select pg_temp.answer('Ann', array[3])$$, 'invalid_option');      -- no option D
select t_expect_error($$select pg_temp.answer('Ann', array[0, 2])$$, 'invalid_option');   -- one answer only
select t_assert((select is_correct from pg_temp.answer('Ann', array[2])), 'quiz: right option is correct');
select t_assert((select not is_correct from pg_temp.answer('Ben', array[1])), 'quiz: wrong option is wrong');

-- true / false ------------------------------------------------------------------------
select pg_temp.start_q(1);
select t_assert((select is_correct from pg_temp.answer('Ann', array[0])), 'true/false: correct');

-- multi: all-or-nothing -------------------------------------------------------------
select pg_temp.start_q(2);
select t_expect_error($$select pg_temp.answer('Ann', array[0, 0])$$, 'invalid_option');  -- duplicates
select t_assert((select is_correct and points_earned > 0 from pg_temp.answer('Ann', array[2, 0])), 'multi: exact set in any order');
select t_assert((select not is_correct and points_earned = 0 from pg_temp.answer('Ben', array[0])), 'multi: partial set is wrong');

-- poll: no correctness, no points, streak kept -------------------------------------------
select pg_temp.start_q(3);
select t_assert((select is_correct is null and points_earned = 0 and new_streak = 3 from pg_temp.answer('Ann', array[1])),
  'poll: no grade, Ann keeps her 3-answer streak');

-- typed answer ----------------------------------------------------------------------------
select pg_temp.start_q(4);
select t_assert(
  (select options is null and correct_options is null from public.session_questions
    where session_id = '00000000-0000-0000-0000-00000000d001' and order_index = 4),
  'type_answer: accepted answers hidden during the question');
select t_expect_error($$select pg_temp.answer('Ann', null, '   ')$$, 'invalid_answer');
select t_assert((select is_correct from pg_temp.answer('Ann', null, '  TOSHKENT. ')), 'type_answer: case/space/dot-insensitive');
select t_assert((select not is_correct from pg_temp.answer('Ben', null, 'Samarqand')), 'type_answer: other text is wrong');
reset role;

select t_assert(public.normalize_answer('O‘zbekiston') = public.normalize_answer('o''zbekiston'), 'apostrophe variants match');
select t_assert(
  (select text_answer from public.answers a join public.questions q on q.id = a.question_id
    where q.order_index = 4 and q.quiz_id = '00000000-0000-0000-0000-00000000c001'
      and a.participant_id = (select participant_id from p1)) = 'TOSHKENT.',
  'typed text is stored trimmed for the teacher');

-- After the result: the view reveals answers -----------------------------------------------
select t_as_teacher(true);
set role anon;
update public.sessions set status = 'question_result' where id = '00000000-0000-0000-0000-00000000d001';
reset role;
select t_as_teacher(false);
set role anon;
select t_assert(
  (select options = '["Toshkent","Tashkent"]'::jsonb from public.session_questions
    where session_id = '00000000-0000-0000-0000-00000000d001' and order_index = 4),
  'type_answer: accepted answers shown after the result');
select t_assert(
  (select correct_options = '{0,2}' from public.session_questions
    where session_id = '00000000-0000-0000-0000-00000000d001' and order_index = 2),
  'multi: correct set revealed');
reset role;

select t_assert((select score from public.participants where id = (select participant_id from p1)) > 0, 'Ann scored');
