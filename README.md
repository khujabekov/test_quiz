# Classroom Quiz

Real-time Kahoot-style quiz for the classroom: Next.js (App Router), Tailwind, Supabase (Postgres + Realtime).

| Route | Who | What |
|---|---|---|
| `/admin` | Teacher | Quiz list (search, duplicate), editor, `.docx` / `.xlsx` / `.txt` importer |
| `/admin/sessions` | Teacher | Past sessions: reopen, re-download results, delete |
| `/host/[sessionId]` | Teacher, on the projector | Lobby + QR, questions, leaderboard, podium |
| `/play?pin=123456` | Students, on phones | Join, answer, see rank |

## 1. Set up Supabase

1. Create a project at <https://supabase.com> (free tier is fine for ~30 devices).
2. **SQL Editor → New query**: run the files in `supabase/migrations/` **in order**, one at a time:
   `001_init.sql` → `002_…` → `003_…` → `004_…` → `005_harden_answers.sql` → `006_question_images.sql`.
3. **Set your teacher PIN** (the migration seeds `1234`):
   ```sql
   update public.app_config
      set value = encode(sha256('YOUR_PIN'::bytea), 'hex')
    where key = 'admin_pin_sha256';
   ```
4. **Project Settings → API**: copy the *Project URL* and the *anon public* key.
   (Never use the `service_role` key in this project.)
5. Check **Database → Replication** (or *Publications*): `sessions`, `participants`, `answers` should be in `supabase_realtime` (001 does this).

## 2. Run locally

```bash
cp .env.example .env.local   # fill in the three values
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
   - `NEXT_PUBLIC_ADMIN_PIN` — must equal the PIN you hashed in step 1.3
4. Deploy. These variables are baked in at build time, so **redeploy after changing any of them**.
5. Open `https://<your-app>.vercel.app/admin`, log in, create a quiz, press *Start Live Session*.
   Students scan the QR code — it uses whatever domain the host screen was opened on.

CLI alternative: `npx vercel` then `npx vercel --prod`.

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
  `session_questions` view (which nulls `correct_option_index` until the result), submit through
  `/api/submit-answer`, and scoring happens inside the `submit_answer()` database function.
  `answers` rows are readable only by the teacher; players get their own answer via `my_answer()`.
- The teacher PIN is checked by the database (`x-admin-pin` header vs a SHA-256 hash). Because it lives in a
  `NEXT_PUBLIC_` variable it is visible in the browser bundle — fine for a classroom, not real authentication.
- A student who opens the host URL can't do anything without the PIN, but treat the session link as semi-private.

## Scripts

`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck`
