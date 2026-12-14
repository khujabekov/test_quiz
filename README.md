# Classroom Quiz

Real-time Kahoot-style quiz for the classroom: Next.js (App Router), Tailwind, Supabase (Postgres + Realtime).
Interface in Uzbek, Russian and English.

| Route | Who | What |
|---|---|---|
| `/admin` | Teacher | Quiz list (search, duplicate), editor, `.docx` / `.xlsx` / `.txt` importer, AI generator |
| `/admin/sessions` | Teacher | Past sessions: reopen, re-download results, delete |
| `/host/[sessionId]` | Teacher, on the projector | Live: lobby + QR, questions, leaderboard, podium. Homework: progress table |
| `/play?pin=123456` | Students, on phones | Join, answer, see rank |

**Question types:** quiz (2–4 options, one correct), true / false, multiple answers (all-or-nothing),
poll (no right answer, no points) and typed answer (any of up to 4 accepted spellings; case, spaces,
apostrophe style and a final dot are ignored).

**Two ways to play:** a *live session* on the projector, or *homework* (the green book button on a quiz card):
students play alone on their phones until a deadline, each question keeps its timer on the server,
and the teacher watches progress and downloads the same CSV / Excel results.

## 1. Set up Supabase

1. Create a project at <https://supabase.com> (free tier is fine for ~30 devices).
2. **SQL Editor → New query**: run the files in `supabase/migrations/` **in order**, one at a time:
   `001_init.sql` → `002_…` → … → `009_homework.sql`.
3. **Set your teacher PIN — at least 10 characters** (the database refuses shorter ones, including the seeded `1234`):
   ```sql
   update public.app_config
      set value = encode(sha256(convert_to('YOUR-LONG-PIN', 'UTF8')), 'hex')
    where key = 'admin_pin_sha256';
   ```
   The PIN exists only as this hash. It is not an environment variable and never reaches the browser bundle.
4. **Project Settings → API**: copy the *Project URL* and the *anon public* key.
   (Never use the `service_role` key in this project.)
5. Check **Database → Replication** (or *Publications*): `sessions`, `participants`, `answers` should be in `supabase_realtime` (001 does this).

## 2. Run locally

```bash
cp .env.example .env.local   # fill in the Supabase URL and anon key (+ OpenRouter key for AI)
npm install
npm run dev                  # http://localhost:3000
```

For phones on the same Wi-Fi, open the host screen via your computer's LAN address
(e.g. `http://192.168.1.20:3000/admin`) so the QR code points at an address phones can reach.

## 3. Deploy to Vercel

1. Push the project to a GitHub repository (`.env.local` is git-ignored).
2. <https://vercel.com/new> → import the repo. Framework is auto-detected as Next.js.
3. **Environment Variables** (Production, and Preview if you want):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `OPENROUTER_API_KEY` — optional, for the AI question generator (server-only)
4. Deploy. The `NEXT_PUBLIC_` variables are baked in at build time, so **redeploy after changing any of them**.
5. Open `https://<your-app>.vercel.app/admin`, log in, create a quiz, press *Start Live Session*.
   Students scan the QR code — it uses whatever domain the host screen was opened on.

CLI alternative: `npx vercel` then `npx vercel --prod`.

## Upgrading an existing installation

If you set the app up before migrations 007–009:

1. Pick a time when **no game is running and no homework is open**.
2. In the Supabase SQL Editor run `007_security.sql`, `008_question_types.sql`, `009_homework.sql`, in that order.
   Existing questions and results are converted automatically.
3. Set a **new PIN of at least 10 characters** (step 1.3). The old 4-digit PIN stops working after 007.
4. On Vercel, **delete `NEXT_PUBLIC_ADMIN_PIN`** (and remove it from `.env.local`), then redeploy.
   It is no longer used, and leaving it would keep the old PIN readable in the JavaScript bundle of older builds.
5. Phones that were in a game during the upgrade have to join again.

## 4. Before a real lesson

- Do a dry run with two phones: join, answer, check the result screen and the podium.
- Press `F` on the host screen for full screen. Shortcuts: `Space` / `→` start or next, `M` mute.
- In the lobby, the ✕ on a nickname removes that player. During a question, *Show results now* stops the timer early.
- The host screen and the phones ask the browser to stay awake during the game (Screen Wake Lock, where supported).
- The Excel export has two sheets: *Results* (per player, with accuracy %) and *Questions*
  (per question: % correct and how many picked A/B/C/D) — handy for spotting topics to revisit.
  Sound is **off by default**; turn it on with the speaker button (the choice is remembered).
- Browsers only play audio after a click on the page, so click once (e.g. *Start Quiz*) first.

## Security notes

- Correct answers never reach students while a question is live: players read the
  `session_questions` view (which hides `correct_options`, and the accepted answers of typed questions,
  until the result), submit through `/api/submit-answer`, and scoring happens inside the `submit_answer()`
  database function. `answers` rows are readable only by the teacher; players get their own answer via `my_answer()`.
  In homework, `hw_next()` serves one question at a time and never the correct answer.
- The teacher PIN is checked only by the database (`x-admin-pin` header vs a SHA-256 hash) and must be at least
  10 characters, so it cannot be guessed by trying combinations. It is not shipped in the JavaScript bundle.
  It is still one shared secret, not per-teacher accounts: change it if it leaks.
- Every player gets a random secret from `join_session()`; answering requires it, so nobody can answer on
  someone else's behalf even though player ids are public (the lobby and leaderboard need them).
- Joining goes through `join_session()`: a session holds at most 200 players, live sessions stop accepting
  players after 24 hours, homework after its deadline. The teacher can remove any player.
- Known limitation: the PINs of open sessions can be listed through the public Supabase API by someone who
  knows how, so an outsider could join a game. The cap and the remove button limit the damage.
- Questions of a quiz cannot be edited while it is being played or assigned as open homework.
- CSV exports defuse spreadsheet formulas in nicknames (`=HYPERLINK(…)` etc.); pages send
  `X-Frame-Options: DENY` and related headers.

## Scripts and tests

`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck`

- `npm test` — unit tests (importers, scoring helpers, exports, translations) with Vitest.
- `npm run test:db` — runs every migration and the SQL tests in `supabase/tests/` on an in-memory Postgres
  (PGlite). Checks the security rules (PIN, player secrets, RLS), question types and homework.
  It never touches your Supabase project.

GitHub Actions (`.github/workflows/ci.yml`) runs all of these plus a production build on every push and pull request.

Manual end-to-end checklist with real phones: [TESTING.md](TESTING.md).
