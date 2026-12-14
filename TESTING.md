# Dry-run checklist (2 phones + 1 computer)

Use a short quiz with 10s limits. Import it from the sample `.txt` template to test the importer too:
it contains one question of every type (quiz, true/false, multiple answers, poll, typed answer).

Before the manual run: `npm test` and `npm run test:db` must pass (CI runs them too).

## Setup
- [ ] Migrations 001–009 ran in order; teacher PIN (10+ characters) hash updated; `.env.local` / Vercel vars set
- [ ] `NEXT_PUBLIC_ADMIN_PIN` is gone from `.env.local` and Vercel
- [ ] Deployed (or LAN address) URL opens on both phones and the computer

## Teacher
- [ ] `/admin`: wrong PIN is rejected, a PIN under 10 characters gets the "too short" message, right PIN logs in
- [ ] In the browser's DevTools → Sources, search the JS for your PIN: it is not there
- [ ] Switch the language UZ → RU → EN on `/admin`, `/play` and the host screen: every text changes, nothing is blank
- [ ] Import the `.txt` sample, then an `.xlsx` and a `.docx`; fix one error in the preview; save
- [ ] Import the RU sample (with `А) Б) В) Г)` letters too) and the UZ sample: all 7 questions come in with the right types
- [ ] In the editor, switch one question through every type; add/remove options (2–4); mark two answers on a "multiple answers" one
- [ ] Reorder two questions, save, reopen: order kept
- [ ] Duplicate a quiz from the list: the copy has the same questions and images; search finds it
- [ ] Start Live Session opens `/host/...`; QR and PIN are readable from the back of the room

## Join
- [ ] Phone A scans the QR: PIN is locked, only nickname is asked
- [ ] Phone B uses `/play` and types the PIN by hand
- [ ] Phone B tries Phone A's nickname: "taken" message
- [ ] Refresh Phone A in the lobby: still joined, same nickname
- [ ] Nicknames appear on the host screen, counter shows 2; Phone A's lobby says "2 players" within ~5s
- [ ] Add a third tab, then remove it with the ✕ on its nickname: that tab shows "You left the game" within ~10s

## Question round
- [ ] Press `Space` (or Start Quiz): both phones show the question within ~1s
- [ ] Countdown on phones matches the projector within about a second
- [ ] Phone A taps the correct option fast: buttons lock, "Answer Submitted!"
- [ ] Host counter shows "1 / 2 Answered"
- [ ] Phone A refreshes mid-question: still shows "Submitted", can't answer twice
- [ ] Phone B answers wrong: round ends at once when both have answered
- [ ] Next question: Phone B does not answer: timer ends, results appear, phone shows "No answer"
- [ ] Next question: press *Show results now* before anyone answers: results appear at once

## Question types (one round each)
- [ ] True / false: phones show 2 big buttons
- [ ] Multiple answers: phone lets you tick several and press Send; only the exact set scores
- [ ] Poll: results show votes with no ✓, phones show "Vote counted!", nobody gets points, streaks are kept
- [ ] Typed answer: phone shows a text box; "  TASHKENT. " counts as correct; the host lists what the class typed, grouped
- [ ] A 2- or 3-option quiz question shows only that many buttons on phones and bars on the host

## Results
- [ ] Bar chart counts match what was tapped; correct option highlighted
- [ ] Phone A: green "Correct! +N pts" (N near 1000 if fast), rank 1st
- [ ] Phone B: red "Incorrect" with the correct answer, rank 2nd
- [ ] Leaderboard shows +points and rank arrows; `Space` / `→` goes to the next question

## Cheating checks
- [ ] On a phone, open DevTools (or Chrome remote debugging) during a live question: Network tab has no `correct_options` value (and no accepted answers for a typed question); `/rest/v1/answers` returns empty or an error for the anon key
- [ ] `/api/submit-answer` response is just `{"ok":true}`
- [ ] Copy Phone B's `participantId` (it is public) into Phone A's request with Phone A's secret: the server answers 404 `participant_not_found`
- [ ] While a question is on screen, try to save the quiz in the editor: "This quiz is being played right now…"

## Reconnection
- [ ] Phone on Wi-Fi: turn on airplane mode for ~10s during the lobby, then off: "Reconnecting…" bar appears, then clears and state catches up
- [ ] Repeat during a result screen: phone reaches the new question after reconnecting
- [ ] Lock Phone A for 20s mid-game, unlock: it shows the current screen within a few seconds

## Finish
- [ ] Last question shows "Finish Quiz"; podium plays confetti
- [ ] Phones show medal/rank and total score
- [ ] Export CSV and Excel open correctly (check names with accents); Excel has a *Questions* sheet
- [ ] `/admin/sessions` lists the game; CSV/Excel download from there; *Podium* reopens it
- [ ] `F` toggles full screen; `M` toggles sound (sound is off by default; click once on the page first)

## Homework
- [ ] On a quiz card press the green book button, keep the default deadline, Assign: the progress page shows the QR, PIN and link
- [ ] Phone A joins, presses Start: question text, picture (if any) and timer are on the phone
- [ ] Reload Phone A mid-question: same question, the timer did not restart
- [ ] Answer: the phone says correct / incorrect right away, Next goes on; the teacher's table shows progress and score
- [ ] Let a question time out: it is skipped with "Time's up"
- [ ] Phone A finishes: final place and score; the row says "Finished"
- [ ] Phone B joins and starts; press Close now: Phone B's next action shows "This homework is closed"; new players cannot join
- [ ] `+1 day` reopens it; CSV / Excel downloads work; `/admin/sessions` lists it as "Homework · open"
- [ ] While the homework is open, editing the quiz is refused

## Load test (optional)
- [ ] Open ~30 browser tabs/devices joining one session; all answer within the same few seconds; host leaderboard and counts stay correct
