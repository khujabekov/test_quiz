# Dry-run checklist (2 phones + 1 computer)

Use a 3-question quiz with 10s limits. Import it from the sample `.txt` template to test the importer too.

## Setup
- [ ] Migrations 001–006 ran in order; teacher PIN hash updated; `.env.local` / Vercel vars set
- [ ] Deployed (or LAN address) URL opens on both phones and the computer

## Teacher
- [ ] `/admin`: wrong PIN is rejected, right PIN logs in
- [ ] Import the `.txt` sample, then an `.xlsx` and a `.docx`; fix one error in the preview; save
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

## Results
- [ ] Bar chart counts match what was tapped; correct option highlighted
- [ ] Phone A: green "Correct! +N pts" (N near 1000 if fast), rank 1st
- [ ] Phone B: red "Incorrect" with the correct answer, rank 2nd
- [ ] Leaderboard shows +points and rank arrows; `Space` / `→` goes to the next question

## Cheating checks
- [ ] On a phone, open DevTools (or Chrome remote debugging) during a live question: Network tab has no `correct_option_index` value; `/rest/v1/answers` returns empty or an error for the anon key
- [ ] `/api/submit-answer` response is just `{"ok":true}`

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

## Load test (optional)
- [ ] Open ~30 browser tabs/devices joining one session; all answer within the same few seconds; host leaderboard and counts stay correct
