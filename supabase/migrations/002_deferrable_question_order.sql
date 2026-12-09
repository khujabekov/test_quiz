-- Only needed if you already ran 001 before this change.
-- Lets the quiz editor reorder questions in a single upsert.
alter table public.questions drop constraint if exists questions_unique_order;
alter table public.questions
  add constraint questions_unique_order unique (quiz_id, order_index) deferrable initially deferred;
