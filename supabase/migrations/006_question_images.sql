-- Run after 001-005. Optional picture for each question.
--
-- The editor shrinks the picture in the browser (max 1280px, JPEG) and stores
-- it inline as a data URL, so no Storage bucket or extra policies are needed.
-- Only the teacher can read/write `questions` (RLS from 001), and the host
-- screen loads it with the teacher client.

alter table public.questions
  add column if not exists image_url text;

alter table public.questions
  drop constraint if exists questions_image_url_check;
alter table public.questions
  add constraint questions_image_url_check check (
    image_url is null
    or (
      char_length(image_url) <= 1500000
      and (image_url like 'data:image/%' or image_url like 'https://%')
    )
  );
