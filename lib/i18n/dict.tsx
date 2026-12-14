import type { ReactNode } from "react";
import type { Lang } from "./config";

/*
 * All UI text. `en` defines the shape; `uz` and `ru` must match it (TypeScript checks).
 * Uzbek uses the Latin script with ‘ for o‘/g‘ and ’ for the tutuq belgisi.
 */

const en = {
  languageLabel: "Language",

  home: {
    title: "Classroom Quiz",
    pinPlaceholder: "Game PIN",
    enter: "Enter",
    teacherLogin: "Teacher login",
  },

  login: {
    title: "Teacher login",
    subtitle: "Enter the admin PIN to continue",
    placeholder: "PIN",
    wrongPin: "Wrong PIN. Try again!",
    tooShort: (n: number) =>
      `The PIN must be at least ${n} characters. If yours is shorter, set a longer one in Supabase (see README, step 1.3).`,
    submit: "Let’s go!",
  },

  common: {
    close: "Close",
    cancel: "Cancel",
    allQuizzes: "All quizzes",
    seconds: (t: number) => `${t}s`,
    questionCount: (n: number) => `${n} question${n === 1 ? "" : "s"}`,
    preview: (n: number) => `Preview (${n})`,
    needFixing: (n: number) => `${n} need fixing`,
    addToQuiz: (n: number) => `Add ${n} question${n === 1 ? "" : "s"} to quiz`,
    reconnecting: "Reconnecting…",
    pin: (p: string) => `PIN ${p}`,
  },

  list: {
    title: "My quizzes",
    historyTitle: "Past sessions and results",
    history: "History",
    newQuiz: "New quiz",
    logout: "Log out",
    search: "Search quizzes…",
    emptyTitle: "No quizzes yet",
    emptyText: "Create one by hand or import a .docx, .xlsx or .txt file.",
    noMatch: (s: string) => `No quiz matches “${s}”.`,
    addFirst: "Add questions first",
    startTitle: "Start live session",
    start: "Start Live Session",
    edit: "Edit",
    duplicate: "Duplicate",
    pastSessions: "Past sessions",
    delete: "Delete",
    copySuffix: " (copy)",
    copyFailed: "Could not copy the quiz",
    confirmDelete: (title: string) =>
      `Delete "${title}" and all its questions and past sessions? This cannot be undone.`,
  },

  history: {
    status: { waiting: "Lobby open", inProgress: "In progress", finished: "Finished", homeworkOpen: "Homework · open" },
    title: "Past sessions",
    only: "Only",
    showAll: "show all quizzes",
    subtitle: "Download results again, reopen a game, or clean up old ones.",
    emptyTitle: "No sessions yet",
    emptyText: "Start a live session from your quiz list.",
    deletedQuiz: "Deleted quiz",
    openPodium: "Open the podium",
    continueHosting: "Continue hosting",
    podium: "Podium",
    resume: "Resume",
    downloadCsv: "Download CSV",
    downloadExcel: "Download Excel",
    deleteSession: "Delete session",
    confirmDelete: (pin: string) =>
      `Delete the session with PIN ${pin} and all its players' answers? This cannot be undone.`,
    showMore: "Show more",
  },

  homework: {
    assign: "Homework",
    assignTitle: "Assign as homework",
    assignText:
      "Students play on their own phones, at their own pace, until the deadline. Every question keeps its timer, and reloading the page does not reset it.",
    deadline: "Deadline",
    deadlinePast: "Pick a deadline in the future.",
    create: "Assign",
    badge: "Homework",
    share: "Share with the class",
    shareText: "Students open the link or scan the code, then type a nickname.",
    copyLink: "Copy link",
    copied: "Copied!",
    due: (date: string) => `Due ${date}`,
    closed: "Closed",
    closeNow: "Close now",
    confirmClose: "Close this homework now? Students will not be able to answer any more.",
    extend: "+1 day",
    summary: (joined: number, finished: number) => `${joined} joined · ${finished} finished`,
    student: "Student",
    progress: "Progress",
    correct: "Correct",
    score: "Score",
    state: "Status",
    stateDone: "Finished",
    stateWorking: "Working",
    stateNotStarted: "Not started",
    empty: "No one has joined yet. Share the link above.",
    // Player side
    intro: (n: number) => `Homework · ${n} question${n === 1 ? "" : "s"}`,
    introText: "Each question has a timer. Once you start, it keeps running even if you close the page.",
    start: "Start",
    next: "Next question",
    finish: "See my result",
    questionOf: (i: number, n: number) => `Question ${i} of ${n}`,
    timeUp: "Time’s up — this one counts as unanswered.",
    doneTitle: "All done!",
    doneText: "Your answers are saved. Your place can still change while classmates finish.",
    closedTitle: "This homework is closed",
    closedText: "The teacher closed it or the deadline has passed.",
  },

  editor: {
    loadFailed: "Failed to load quiz",
    needTitle: "Give your quiz a title.",
    needQuestion: "Add at least one question.",
    needsFixing: (n: number, more: number) => `Question ${n} needs fixing${more > 0 ? ` (+${more} more)` : ""}.`,
    saveFailed: "Save failed",
    quizIsLive:
      "This quiz is being played right now or assigned as open homework. Finish the game or close the homework first, then edit it.",
    editTitle: "Edit quiz",
    newTitle: "New quiz",
    titlePlaceholder: "Quiz title",
    descriptionPlaceholder: "Description (optional)",
    draftFound: (n: number) => `You have an unsaved draft of this quiz (${n} questions).`,
    restore: "Restore draft",
    discard: "Discard",
    questions: (n: number) => `Questions (${n})`,
    collapseAll: "Collapse all",
    expandAll: "Expand all",
    generateAi: "Generate with AI",
    import: "Paste / import",
    setAllTimes: "Set time for all questions:",
    addQuestion: "Add question",
    save: "Save quiz",
  },

  card: {
    empty: "Empty question",
    hasImage: "Has image",
    fix: "Fix",
    duplicate: "Duplicate question",
    remove: "Remove question",
    correct: (l: string) => `Correct: ${l}`,
    pickCorrect: "Pick the correct answer",
    moveUp: "Move up",
    moveDown: "Move down",
    collapse: "Collapse",
    questionPlaceholder: "Type your question…  (Enter → next field)",
    imageAlt: "Question image",
    replaceImage: "Replace image",
    removeImage: "Remove image",
    addingImage: "Adding image…",
    addImage: "Add image (optional) — click, drop or paste",
    imageFailed: "Could not add the image.",
    option: (l: string) => `Option ${l}`,
    markCorrectTitle: (n: number) => `Mark as correct (Alt+${n})`,
    markCorrectAria: (l: string) => `Mark option ${l} as correct`,
    correctBadge: "Correct",
    shortcuts: "Enter: next field · Ctrl+Enter: new question · Alt+1–4: correct answer",
    drag: "Drag to reorder",
    typeLabel: "Question type",
    types: {
      quiz: "Quiz",
      true_false: "True / False",
      multi: "Multiple answers",
      poll: "Poll",
      type_answer: "Type answer",
    } as Record<"quiz" | "true_false" | "multi" | "poll" | "type_answer", string>,
    tfTrue: "True",
    tfFalse: "False",
    pickCorrectMulti: "Mark every correct answer",
    addOption: "Add option",
    removeOption: (l: string) => `Remove option ${l}`,
    pollNote: "Poll: no right answer and no points — the class just votes.",
    multiNote: "Players must pick exactly the right set to score.",
    typeAnswerNote:
      "Players type the answer. Any of these counts as correct; capitals, extra spaces, apostrophe styles and a final dot are ignored.",
    answerPlaceholder: (n: number) => `Accepted answer ${n}`,
    addAnswer: "Add another accepted spelling",
    removeAnswer: "Remove this answer",
    errors: {
      question: "Question text is empty",
      option: (l: string) => `Option ${l} is empty`,
      correct: "Mark the correct answer",
      correctMulti: "Mark at least one correct answer",
      answers: "Add at least one accepted answer",
    },
  },

  import: {
    noQuestionsText: "No questions found. Each question needs a line of text followed by A) B) C) D) lines.",
    noQuestionsFile: "No questions found. Check the format below or download a sample template.",
    parseFailed: "Could not parse the file",
    title: "Import questions",
    subtitle: "Paste text, or upload .docx / .xlsx / .txt",
    pasteLabel: "Paste questions",
    pastePlaceholder:
      "1. What is 2 + 2?\nA) 3\n*B) 4\nC) 5\nD) 6\n\n2. Capital of France?\nA) Rome\nB) Paris\nC) Madrid\nD) Berlin\nAnswer: B",
    pasteHint: (
      <>
        Copy from Word / Telegram. Mark the correct one with <code>*B)</code> or an <code>Answer: B</code> line.
      </>
    ) as ReactNode,
    preview: "Preview",
    drop: "Drop a file here or click to browse",
    templates: "Sample templates:",
    formats: "Supported formats",
    formatTxt: (
      <>
        <b>.txt / .docx</b> — question line, then 2–4 <code>A)</code> <code>B)</code> <code>C)</code>{" "}
        <code>D)</code> lines. Mark the correct one with <code>*B) text</code> or an <code>Answer: B</code> line
        (several = multiple answers: <code>Answer: A, C</code>). Optional <code>Time: 30</code> and{" "}
        <code>Type: tf / multi / poll / text</code>; a typed answer lists its spellings:{" "}
        <code>Answer: Tashkent | Toshkent</code>.
      </>
    ) as ReactNode,
    formatXlsx: (
      <>
        <b>.xlsx</b> — columns: Question | Option A | Option B | Option C | Option D | Correct (A/B/C/D, or
        &quot;A, C&quot;) | Time (optional) | Type (optional: tf, multi, poll, text). For a typed answer put the accepted
        spellings in Correct, separated by |. Times snap to 10/20/30/45/60s.
      </>
    ) as ReactNode,
    previewHint: "Edit anything that looks off, or remove questions you don’t want.",
  },

  ai: {
    title: "Generate with AI",
    subtitle: "Choose the settings. You review every question before it is added.",
    topic: "Topic",
    topicPlaceholder: "e.g. Fractions, Photosynthesis, Amir Temur",
    grade: "Grade / level (optional)",
    gradePlaceholder: "e.g. 7th grade, university 1st year",
    count: "Number of questions",
    difficulty: "Difficulty",
    difficulties: { easy: "Easy", medium: "Medium", hard: "Hard" },
    language: "Language of the questions",
    time: "Time per question",
    material: "Lesson material (optional)",
    materialPlaceholder: "Paste a paragraph from the textbook. The AI will ask only about this text.",
    loadFile: "Load .docx / .txt",
    noText: "This file has no text.",
    readFailed: "Could not read the file",
    longFile: (n: string) => `The file is long: only the first ${n} characters will be used.`,
    partial: (got: number, want: number) =>
      `The AI made ${got} usable question(s) out of ${want}. You can generate again or add the rest by hand.`,
    noConnection: "No connection to the server.",
    writing: "Writing questions… (up to a minute)",
    again: "Generate again",
    generate: (n: number) => `Generate ${n} questions`,
    reviewHint:
      "AI can make mistakes. Check that each marked answer is really correct, edit or remove anything that looks off.",
    model: "AI model",
    tiers: { cheap: "Cheap", balanced: "Balanced", best: "Best quality" } as Record<"cheap" | "balanced" | "best", string>,
    reasoning: "Thinking",
    reasoningModes: { auto: "Auto", on: "On", off: "Off" } as Record<"auto" | "on" | "off", string>,
    reasoningHints: {
      auto: "Off when lesson material is given, on for a topic only.",
      on: "More accurate facts, but slower and pricier.",
      off: "Fastest and cheapest; more factual mistakes on a topic only.",
    } as Record<"auto" | "on" | "off", string>,
    restored: "Restored the questions from your last generation.",
    discard: "Discard",
    errors: {
      unauthorized: "Your admin session has expired. Log out and log in again.",
      invalid_request: "Some settings are invalid. Check the form and try again.",
      ai_not_configured: "AI is not set up: add OPENROUTER_API_KEY to .env.local and restart the server.",
      ai_auth: "OpenRouter rejected the API key. Check OPENROUTER_API_KEY.",
      ai_no_credits: "Your OpenRouter balance is empty. Top it up at openrouter.ai.",
      ai_rate_limited: "Too many requests to the AI right now. Wait a minute and try again.",
      ai_timeout: "The AI took too long to answer. Try fewer questions.",
      ai_bad_output: "The AI returned questions in a broken format. Try again.",
      ai_failed: "The AI request failed. Try again in a moment.",
      ai_model_unavailable: "This model is unavailable right now. Pick another model.",
    } as Record<string, string>,
  },

  /** Error codes thrown by lib/ helpers (file parsing, images). */
  libErrors: {
    unsupported_quiz_file: "Unsupported file type. Use .txt, .docx or .xlsx",
    unsupported_lesson_file: "Unsupported file type. Use .txt or .docx",
    read_failed: "Could not read the file",
    not_image: "Please choose an image file.",
    image_unreadable: "This image could not be opened.",
    image_too_large: "This image is too large.",
  } as Record<string, string>,

  host: {
    notFound: "Session not found.",
    backToDashboard: "Back to dashboard",
    noQuestion: (n: number) => `This quiz has no question #${n}.`,
    leave: "Leave host screen",
    mute: "Mute sound effects",
    unmute: "Unmute sound effects",
    soundOn: "Sound on",
    soundOff: "Sound off",
    enterFullscreen: "Enter full screen",
    exitFullscreen: "Exit full screen",
  },

  lobby: {
    scan: "Scan the QR or go to",
    joinPin: "Join PIN",
    waiting: "Waiting for players to join…",
    inLobby: "players in the lobby",
    start: "Start Quiz",
    kickConfirm: (name: string) => `Remove "${name}" from the game?`,
    kick: (name: string) => `Remove ${name}`,
  },

  question: {
    answered: "Answered",
    endNowTitle: "Stop the timer and show the results now",
    endNow: "Show results now",
    hintMulti: "More than one answer can be right — pick them all!",
    hintPoll: "Poll — no wrong answers, just vote",
    hintTrueFalse: "True or false?",
    typeOnPhone: "Type your answer on your phone",
  },

  result: {
    questionOf: (i: number, n: number) => `Question ${i} of ${n}`,
    answers: "Answers",
    correct: "correct",
    leaderboard: "Leaderboard",
    top5: "Top 5",
    showAll: (n: number) => `Show all ${n}`,
    streak: (n: number) => `${n} correct in a row`,
    noAnswer: "no answer",
    voted: "voted",
    votes: "Votes",
    typedAnswers: "What the class typed",
    noTyped: "Nobody typed an answer",
    finish: "Finish Quiz",
    next: "Next Question",
  },

  podium: {
    title: "Final Results",
    exportCsv: "Export CSV",
    exportExcel: "Export Excel",
    dashboard: "Dashboard",
  },

  play: {
    title: "Join Game",
    pinPlaceholder: "Game PIN",
    nickname: "Nickname",
    needNickname: "Type a nickname first!",
    notFound: "Game not found. Check the PIN.",
    alreadyFinished: "This game has already finished.",
    nicknameTaken: "That nickname is taken — try another!",
    sessionFull: "This game is full.",
    joinFailed: "Could not join. Please try again.",
    sendFailed: "Could not send — tap again!",
    leftTitle: "You left the game",
    leftText: "Scan the QR code again to rejoin.",
    joinAnother: "Join another game",
    youreIn: "You’re in!",
    watch: "Watch the big screen",
    playersInLobby: (n: number) => `${n} player${n === 1 ? "" : "s"} in the lobby`,
    sending: "Sending…",
    submitted: "Answer Submitted!",
    waitingOthers: "Waiting for others…",
    tooLate: "Too late!",
    timesUp: "Time’s up!",
    waitingResults: "Waiting for the results…",
    noAnswer: "No answer",
    correct: "Correct!",
    incorrect: "Incorrect",
    points: (n: number) => `+${n} pts`,
    correctAnswerText: (text: string) => `Correct answer — ${text}`,
    streak: (n: number) => `${n} in a row!`,
    place: (r: number) => `You are in ${ordinalEn(r)} place!`,
    scoreLine: (score: string, r: number, n: number) => `${score} pts · ${r} of ${n}`,
    finishedTitle: (r: number) => (r <= 3 ? `${ordinalEn(r)} place!` : `You finished ${ordinalEn(r)}`),
    totalLine: (r: number, n: number) => `total points · ${r} of ${n}`,
    thanks: "Thanks for playing!",
    questionShort: (n: number) => `Q${n}`,
    typeYourAnswer: "Type your answer",
    send: "Send",
    pickAll: "Pick every right answer, then send",
    sendPicked: (n: number) => (n === 0 ? "Pick at least one" : `Send ${n} answer${n === 1 ? "" : "s"}`),
    yourAnswer: (text: string) => `Your answer: ${text}`,
    voted: "Vote counted!",
    pollThanks: "Thanks for voting — no wrong answers here.",
    acceptedAnswers: (text: string) => `Accepted: ${text}`,
  },

  export: {
    rank: "Rank",
    nickname: "Nickname",
    totalScore: "Total score",
    correctAnswers: "Correct answers",
    accuracy: "Accuracy %",
    questionPoints: (i: number) => `Q${i} points`,
    question: "Question",
    correctAnswer: "Correct answer",
    answered: "Answered",
    correct: "Correct",
    correctPct: "Correct %",
    noAnswer: "No answer",
    type: "Type",
    typedAnswers: "Typed answers",
    resultsSheet: "Results",
    questionsSheet: "Questions",
  },

  templates: {
    xlsxHeader: [
      "Question",
      "Option A",
      "Option B",
      "Option C",
      "Option D",
      "Correct (A/B/C/D)",
      "Time (optional)",
      "Type (optional)",
    ],
    sheet: "Questions",
    txt: `What is 2 + 2?
A) 3
*B) 4
C) 5
D) 6
Time: 10

Which planet is known as the Red Planet?
A) Venus
B) Jupiter
C) Mars
D) Saturn
Answer: C
Time: 20

What is the capital of France?
A) Rome
B) Paris
C) Madrid
D) Berlin
Answer: B

Water boils at 100 °C at sea level.
Type: tf
Answer: A

Which numbers are prime?
*A) 2
B) 4
*C) 5
D) 9

Which subject do you like most?
Type: poll
A) Maths
B) Science
C) Art

What is the capital of Uzbekistan?
Type: text
Answer: Tashkent | Toshkent
`,
    rows: [
      ["What is 2 + 2?", "3", "4", "5", "6", "B", 10, ""],
      ["Which planet is known as the Red Planet?", "Venus", "Jupiter", "Mars", "Saturn", "C", 20, ""],
      ["Water boils at 100 °C at sea level.", "True", "False", "", "", "A", "", "tf"],
      ["Which numbers are prime?", "2", "4", "5", "9", "A, C", "", "multi"],
      ["Which subject do you like most?", "Maths", "Science", "Art", "", "", "", "poll"],
      ["What is the capital of Uzbekistan?", "", "", "", "", "Tashkent | Toshkent", 30, "text"],
    ] as (string | number)[][],
  },
};

export type Dict = typeof en;

function ordinalEn(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;
}

const uz: Dict = {
  languageLabel: "Til",

  home: {
    title: "Sinf viktorinasi",
    pinPlaceholder: "O‘yin PIN kodi",
    enter: "Kirish",
    teacherLogin: "O‘qituvchi uchun kirish",
  },

  login: {
    title: "O‘qituvchi uchun kirish",
    subtitle: "Davom etish uchun admin PIN kodini kiriting",
    placeholder: "PIN",
    wrongPin: "PIN noto‘g‘ri. Qaytadan urinib ko‘ring!",
    tooShort: (n) =>
      `PIN kamida ${n} belgidan iborat bo‘lishi kerak. Sizniki qisqaroq bo‘lsa, Supabase’da uzunroq PIN o‘rnating (README, 1.3-qadam).`,
    submit: "Kirish",
  },

  common: {
    close: "Yopish",
    cancel: "Bekor qilish",
    allQuizzes: "Barcha testlar",
    seconds: (t) => `${t} s`,
    questionCount: (n) => `${n} ta savol`,
    preview: (n) => `Ko‘rib chiqish (${n})`,
    needFixing: (n) => `${n} tasini tuzatish kerak`,
    addToQuiz: (n) => `${n} ta savolni testga qo‘shish`,
    reconnecting: "Qayta ulanmoqda…",
    pin: (p) => `PIN ${p}`,
  },

  list: {
    title: "Mening testlarim",
    historyTitle: "O‘tgan o‘yinlar va natijalar",
    history: "Tarix",
    newQuiz: "Yangi test",
    logout: "Chiqish",
    search: "Testlarni qidirish…",
    emptyTitle: "Hali testlar yo‘q",
    emptyText: "Qo‘lda yarating yoki .docx, .xlsx yoki .txt faylni import qiling.",
    noMatch: (s) => `“${s}” bo‘yicha test topilmadi.`,
    addFirst: "Avval savollar qo‘shing",
    startTitle: "Jonli o‘yinni boshlash",
    start: "Jonli o‘yinni boshlash",
    edit: "Tahrirlash",
    duplicate: "Nusxa olish",
    pastSessions: "O‘tgan o‘yinlar",
    delete: "O‘chirish",
    copySuffix: " (nusxa)",
    copyFailed: "Testdan nusxa olib bo‘lmadi",
    confirmDelete: (title) =>
      `“${title}” testi, uning barcha savollari va o‘tgan o‘yinlari o‘chirilsinmi? Buni ortga qaytarib bo‘lmaydi.`,
  },

  history: {
    status: { waiting: "Kutish xonasi ochiq", inProgress: "Davom etmoqda", finished: "Tugagan", homeworkOpen: "Uyga vazifa · ochiq" },
    title: "O‘tgan o‘yinlar",
    only: "Faqat",
    showAll: "barcha testlarni ko‘rsatish",
    subtitle: "Natijalarni qayta yuklab oling, o‘yinni qayta oching yoki eskilarini o‘chiring.",
    emptyTitle: "Hali o‘yinlar yo‘q",
    emptyText: "Testlar ro‘yxatidan jonli o‘yin boshlang.",
    deletedQuiz: "O‘chirilgan test",
    openPodium: "G‘oliblar shohsupasini ochish",
    continueHosting: "O‘yinni davom ettirish",
    podium: "Shohsupa",
    resume: "Davom etish",
    downloadCsv: "CSV yuklab olish",
    downloadExcel: "Excel yuklab olish",
    deleteSession: "O‘yinni o‘chirish",
    confirmDelete: (pin) =>
      `PIN kodi ${pin} bo‘lgan o‘yin va undagi barcha o‘yinchilar javoblari o‘chirilsinmi? Buni ortga qaytarib bo‘lmaydi.`,
    showMore: "Yana ko‘rsatish",
  },

  homework: {
    assign: "Uyga vazifa",
    assignTitle: "Uyga vazifa sifatida berish",
    assignText:
      "O‘quvchilar muddat tugaguncha o‘z telefonida, o‘z tezligida ishlaydi. Har bir savolning taymeri bor, sahifani qayta yuklash uni qaytadan boshlamaydi.",
    deadline: "Muddat",
    deadlinePast: "Kelajakdagi muddatni tanlang.",
    create: "Berish",
    badge: "Uyga vazifa",
    share: "Sinf bilan ulashing",
    shareText: "O‘quvchilar havolani ochadi yoki kodni skanerlaydi, so‘ng taxallus yozadi.",
    copyLink: "Havolani nusxalash",
    copied: "Nusxalandi!",
    due: (date) => `Muddat: ${date}`,
    closed: "Yopilgan",
    closeNow: "Hozir yopish",
    confirmClose: "Uyga vazifani hozir yopasizmi? O‘quvchilar boshqa javob bera olmaydi.",
    extend: "+1 kun",
    summary: (joined, finished) => `${joined} kishi qo‘shildi · ${finished} kishi tugatdi`,
    student: "O‘quvchi",
    progress: "Jarayon",
    correct: "To‘g‘ri",
    score: "Ball",
    state: "Holat",
    stateDone: "Tugatdi",
    stateWorking: "Ishlamoqda",
    stateNotStarted: "Boshlamagan",
    empty: "Hali hech kim qo‘shilmadi. Yuqoridagi havolani ulashing.",
    intro: (n) => `Uyga vazifa · ${n} ta savol`,
    introText: "Har bir savolning taymeri bor. Boshlaganingizdan keyin sahifani yopsangiz ham vaqt to‘xtamaydi.",
    start: "Boshlash",
    next: "Keyingi savol",
    finish: "Natijamni ko‘rish",
    questionOf: (i, n) => `${n} ta savoldan ${i}-savol`,
    timeUp: "Vaqt tugadi — bu savol javobsiz hisoblanadi.",
    doneTitle: "Hammasi tayyor!",
    doneText: "Javoblaringiz saqlandi. Sinfdoshlaringiz tugatguncha o‘rningiz o‘zgarishi mumkin.",
    closedTitle: "Bu uyga vazifa yopilgan",
    closedText: "O‘qituvchi uni yopgan yoki muddat tugagan.",
  },

  editor: {
    loadFailed: "Testni yuklab bo‘lmadi",
    needTitle: "Testga nom bering.",
    needQuestion: "Kamida bitta savol qo‘shing.",
    needsFixing: (n, more) => `${n}-savolni tuzatish kerak${more > 0 ? ` (yana ${more} ta)` : ""}.`,
    saveFailed: "Saqlab bo‘lmadi",
    quizIsLive:
      "Bu test hozir o‘ynalmoqda yoki ochiq uyga vazifa sifatida berilgan. Avval o‘yinni tugating yoki uyga vazifani yoping, keyin tahrirlang.",
    editTitle: "Testni tahrirlash",
    newTitle: "Yangi test",
    titlePlaceholder: "Test nomi",
    descriptionPlaceholder: "Tavsif (ixtiyoriy)",
    draftFound: (n) => `Bu testning saqlanmagan qoralamasi bor (${n} ta savol).`,
    restore: "Qoralamani tiklash",
    discard: "Tashlab yuborish",
    questions: (n) => `Savollar (${n})`,
    collapseAll: "Hammasini yig‘ish",
    expandAll: "Hammasini ochish",
    generateAi: "AI bilan yaratish",
    import: "Joylash / import",
    setAllTimes: "Barcha savollar uchun vaqt:",
    addQuestion: "Savol qo‘shish",
    save: "Testni saqlash",
  },

  card: {
    empty: "Bo‘sh savol",
    hasImage: "Rasm bor",
    fix: "Tuzatish",
    duplicate: "Savoldan nusxa olish",
    remove: "Savolni o‘chirish",
    correct: (l) => `To‘g‘ri: ${l}`,
    pickCorrect: "To‘g‘ri javobni belgilang",
    moveUp: "Yuqoriga",
    moveDown: "Pastga",
    collapse: "Yig‘ish",
    questionPlaceholder: "Savolni yozing…  (Enter → keyingi maydon)",
    imageAlt: "Savol rasmi",
    replaceImage: "Rasmni almashtirish",
    removeImage: "Rasmni o‘chirish",
    addingImage: "Rasm qo‘shilmoqda…",
    addImage: "Rasm qo‘shish (ixtiyoriy) — bosing, tashlang yoki joylang",
    imageFailed: "Rasmni qo‘shib bo‘lmadi.",
    option: (l) => `${l} variant`,
    markCorrectTitle: (n) => `To‘g‘ri deb belgilash (Alt+${n})`,
    markCorrectAria: (l) => `${l} variantni to‘g‘ri deb belgilash`,
    correctBadge: "To‘g‘ri",
    shortcuts: "Enter: keyingi maydon · Ctrl+Enter: yangi savol · Alt+1–4: to‘g‘ri javob",
    drag: "Tartibni o‘zgartirish uchun torting",
    typeLabel: "Savol turi",
    types: {
      quiz: "Test",
      true_false: "To‘g‘ri / Noto‘g‘ri",
      multi: "Bir nechta javob",
      poll: "So‘rovnoma",
      type_answer: "Yozma javob",
    },
    tfTrue: "To‘g‘ri",
    tfFalse: "Noto‘g‘ri",
    pickCorrectMulti: "Barcha to‘g‘ri javoblarni belgilang",
    addOption: "Variant qo‘shish",
    removeOption: (l) => `${l} variantni o‘chirish`,
    pollNote: "So‘rovnoma: to‘g‘ri javob ham, ball ham yo‘q — sinf shunchaki ovoz beradi.",
    multiNote: "Ball olish uchun o‘yinchi aynan to‘g‘ri variantlar to‘plamini tanlashi kerak.",
    typeAnswerNote:
      "O‘yinchilar javobni yozadi. Quyidagilardan istalgani to‘g‘ri hisoblanadi; katta-kichik harf, ortiqcha bo‘sh joy, apostrof turi va oxiridagi nuqta hisobga olinmaydi.",
    answerPlaceholder: (n) => `Qabul qilinadigan javob ${n}`,
    addAnswer: "Yana bir yozilish variantini qo‘shish",
    removeAnswer: "Bu javobni o‘chirish",
    errors: {
      question: "Savol matni bo‘sh",
      option: (l) => `${l} variant bo‘sh`,
      correct: "To‘g‘ri javobni belgilang",
      correctMulti: "Kamida bitta to‘g‘ri javobni belgilang",
      answers: "Kamida bitta qabul qilinadigan javob kiriting",
    },
  },

  import: {
    noQuestionsText:
      "Savollar topilmadi. Har bir savol matn qatoridan va undan keyingi A) B) C) D) qatorlaridan iborat bo‘lishi kerak.",
    noQuestionsFile: "Savollar topilmadi. Quyidagi formatni tekshiring yoki namuna shablonni yuklab oling.",
    parseFailed: "Faylni o‘qib bo‘lmadi",
    title: "Savollarni import qilish",
    subtitle: "Matnni joylang yoki .docx / .xlsx / .txt fayl yuklang",
    pasteLabel: "Savollarni joylang",
    pastePlaceholder:
      "1. 2 + 2 nechiga teng?\nA) 3\n*B) 4\nC) 5\nD) 6\n\n2. Fransiyaning poytaxti qaysi?\nA) Rim\nB) Parij\nC) Madrid\nD) Berlin\nJavob: B",
    pasteHint: (
      <>
        Word / Telegram’dan nusxa oling. To‘g‘ri javobni <code>*B)</code> yoki <code>Javob: B</code> qatori bilan
        belgilang.
      </>
    ),
    preview: "Ko‘rib chiqish",
    drop: "Faylni shu yerga tashlang yoki tanlash uchun bosing",
    templates: "Namuna shablonlar:",
    formats: "Qo‘llab-quvvatlanadigan formatlar",
    formatTxt: (
      <>
        <b>.txt / .docx</b> — savol qatori, keyin 2–4 ta <code>A)</code> <code>B)</code> <code>C)</code>{" "}
        <code>D)</code> qatori. To‘g‘ri javobni <code>*B) matn</code> yoki <code>Javob: B</code> qatori bilan
        belgilang (bir nechtasi bo‘lsa: <code>Javob: A, C</code>). Ixtiyoriy: <code>Vaqt: 30</code> va{" "}
        <code>Tur: tf / multi / so‘rovnoma / yozma</code>; yozma javob uchun barcha yozilishlari:{" "}
        <code>Javob: Toshkent | Tashkent</code>.
      </>
    ),
    formatXlsx: (
      <>
        <b>.xlsx</b> — ustunlar: Savol | A variant | B variant | C variant | D variant | To‘g‘ri (A/B/C/D) | Vaqt
        (ixtiyoriy). Vaqt 10/20/30/45/60 soniyaga yaxlitlanadi.
      </>
    ),
    previewHint: "Noto‘g‘ri ko‘ringan joylarni tahrirlang yoki keraksiz savollarni o‘chiring.",
  },

  ai: {
    title: "AI bilan yaratish",
    subtitle: "Sozlamalarni tanlang. Har bir savolni qo‘shishdan oldin ko‘rib chiqasiz.",
    topic: "Mavzu",
    topicPlaceholder: "masalan: Kasrlar, Fotosintez, Amir Temur",
    grade: "Sinf / daraja (ixtiyoriy)",
    gradePlaceholder: "masalan: 7-sinf, universitet 1-kurs",
    count: "Savollar soni",
    difficulty: "Qiyinlik",
    difficulties: { easy: "Oson", medium: "O‘rtacha", hard: "Qiyin" },
    language: "Savollar tili",
    time: "Har bir savol uchun vaqt",
    material: "Dars materiali (ixtiyoriy)",
    materialPlaceholder: "Darslikdan parcha joylang. AI faqat shu matn bo‘yicha savol tuzadi.",
    loadFile: ".docx / .txt yuklash",
    noText: "Bu faylda matn yo‘q.",
    readFailed: "Faylni o‘qib bo‘lmadi",
    longFile: (n) => `Fayl uzun: faqat dastlabki ${n} ta belgi ishlatiladi.`,
    partial: (got, want) =>
      `AI ${want} tadan ${got} ta yaroqli savol tuzdi. Qayta yaratishingiz yoki qolganini qo‘lda qo‘shishingiz mumkin.`,
    noConnection: "Server bilan aloqa yo‘q.",
    writing: "Savollar yozilmoqda… (bir daqiqagacha)",
    again: "Qayta yaratish",
    generate: (n) => `${n} ta savol yaratish`,
    reviewHint:
      "AI xato qilishi mumkin. Belgilangan har bir javob haqiqatan to‘g‘riligini tekshiring, noto‘g‘ri ko‘ringanlarini tahrirlang yoki o‘chiring.",
    model: "AI modeli",
    tiers: { cheap: "Arzon", balanced: "O‘rtacha", best: "Eng sifatli" },
    reasoning: "Chuqur o‘ylash",
    reasoningModes: { auto: "Avto", on: "Yoqilgan", off: "O‘chiq" },
    reasoningHints: {
      auto: "Dars materiali berilsa o‘chiq, faqat mavzu berilsa yoqiladi.",
      on: "Faktlar aniqroq, lekin sekinroq va qimmatroq.",
      off: "Eng tez va arzon; faqat mavzu berilganda xatolar ko‘proq.",
    },
    restored: "Oxirgi marta yaratilgan savollar tiklandi.",
    discard: "Tozalash",
    errors: {
      unauthorized: "Admin sessiyangiz muddati tugagan. Chiqib, qaytadan kiring.",
      invalid_request: "Ba’zi sozlamalar noto‘g‘ri. Formani tekshirib, qaytadan urinib ko‘ring.",
      ai_not_configured:
        "AI sozlanmagan: .env.local fayliga OPENROUTER_API_KEY qo‘shing va serverni qayta ishga tushiring.",
      ai_auth: "OpenRouter API kalitini rad etdi. OPENROUTER_API_KEY ni tekshiring.",
      ai_no_credits: "OpenRouter balansingiz bo‘sh. openrouter.ai saytida to‘ldiring.",
      ai_rate_limited: "Hozir AI’ga juda ko‘p so‘rov yuborildi. Bir daqiqa kutib, qaytadan urinib ko‘ring.",
      ai_timeout: "AI juda uzoq javob berdi. Kamroq savol so‘rab ko‘ring.",
      ai_bad_output: "AI savollarni buzilgan formatda qaytardi. Qaytadan urinib ko‘ring.",
      ai_failed: "AI so‘rovi bajarilmadi. Birozdan keyin qaytadan urinib ko‘ring.",
      ai_model_unavailable: "Bu model hozir ishlamayapti. Boshqa model tanlang.",
    },
  },

  libErrors: {
    unsupported_quiz_file: "Bu fayl turi qo‘llab-quvvatlanmaydi. .txt, .docx yoki .xlsx dan foydalaning",
    unsupported_lesson_file: "Bu fayl turi qo‘llab-quvvatlanmaydi. .txt yoki .docx dan foydalaning",
    read_failed: "Faylni o‘qib bo‘lmadi",
    not_image: "Iltimos, rasm faylini tanlang.",
    image_unreadable: "Bu rasmni ochib bo‘lmadi.",
    image_too_large: "Bu rasm juda katta.",
  },

  host: {
    notFound: "O‘yin topilmadi.",
    backToDashboard: "Bosh panelga qaytish",
    noQuestion: (n) => `Bu testda ${n}-savol yo‘q.`,
    leave: "Boshqaruv ekranidan chiqish",
    mute: "Ovoz effektlarini o‘chirish",
    unmute: "Ovoz effektlarini yoqish",
    soundOn: "Ovoz yoqilgan",
    soundOff: "Ovoz o‘chirilgan",
    enterFullscreen: "To‘liq ekran",
    exitFullscreen: "To‘liq ekrandan chiqish",
  },

  lobby: {
    scan: "QR kodni skanerlang yoki saytga kiring:",
    joinPin: "Qo‘shilish uchun PIN",
    waiting: "O‘yinchilar qo‘shilishi kutilmoqda…",
    inLobby: "o‘yinchi kutish xonasida",
    start: "Testni boshlash",
    kickConfirm: (name) => `“${name}” o‘yindan chiqarilsinmi?`,
    kick: (name) => `Chiqarish: ${name}`,
  },

  question: {
    answered: "javob berdi",
    endNowTitle: "Taymerni to‘xtatib, natijalarni hozir ko‘rsatish",
    endNow: "Natijalarni hozir ko‘rsatish",
    hintMulti: "Bir nechta javob to‘g‘ri bo‘lishi mumkin — hammasini tanlang!",
    hintPoll: "So‘rovnoma — noto‘g‘ri javob yo‘q, shunchaki ovoz bering",
    hintTrueFalse: "To‘g‘rimi yoki noto‘g‘ri?",
    typeOnPhone: "Javobni telefoningizda yozing",
  },

  result: {
    questionOf: (i, n) => `${i}-savol (jami ${n} ta)`,
    answers: "Javoblar",
    correct: "to‘g‘ri",
    leaderboard: "Reyting",
    top5: "Top 5",
    showAll: (n) => `Hammasi (${n})`,
    streak: (n) => `Ketma-ket ${n} ta to‘g‘ri`,
    noAnswer: "javob yo‘q",
    voted: "ovoz berdi",
    votes: "Ovozlar",
    typedAnswers: "Sinf yozgan javoblar",
    noTyped: "Hech kim javob yozmadi",
    finish: "Testni yakunlash",
    next: "Keyingi savol",
  },

  podium: {
    title: "Yakuniy natijalar",
    exportCsv: "CSV yuklab olish",
    exportExcel: "Excel yuklab olish",
    dashboard: "Bosh panel",
  },

  play: {
    title: "O‘yinga qo‘shilish",
    pinPlaceholder: "O‘yin PIN kodi",
    nickname: "Taxallus",
    needNickname: "Avval taxallus yozing!",
    notFound: "O‘yin topilmadi. PIN kodni tekshiring.",
    alreadyFinished: "Bu o‘yin allaqachon tugagan.",
    nicknameTaken: "Bu taxallus band — boshqasini tanlang!",
    sessionFull: "Bu o‘yinda joy qolmadi.",
    joinFailed: "Qo‘shilib bo‘lmadi. Qaytadan urinib ko‘ring.",
    sendFailed: "Yuborib bo‘lmadi — yana bosing!",
    leftTitle: "Siz o‘yindan chiqdingiz",
    leftText: "Qayta qo‘shilish uchun QR kodni yana skanerlang.",
    joinAnother: "Boshqa o‘yinga qo‘shilish",
    youreIn: "Siz o‘yindasiz!",
    watch: "Katta ekranga qarang",
    playersInLobby: (n) => `Kutish xonasida ${n} ta o‘yinchi`,
    sending: "Yuborilmoqda…",
    submitted: "Javob yuborildi!",
    waitingOthers: "Boshqalar kutilmoqda…",
    tooLate: "Kech qoldingiz!",
    timesUp: "Vaqt tugadi!",
    waitingResults: "Natijalar kutilmoqda…",
    noAnswer: "Javob berilmadi",
    correct: "To‘g‘ri!",
    incorrect: "Noto‘g‘ri",
    points: (n) => `+${n} ball`,
    correctAnswerText: (text) => `To‘g‘ri javob — ${text}`,
    streak: (n) => `Ketma-ket ${n} ta!`,
    place: (r) => `Siz ${r}-o‘rindasiz!`,
    scoreLine: (score, r, n) => `${score} ball · ${n} kishidan ${r}-o‘rin`,
    finishedTitle: (r) => (r <= 3 ? `${r}-o‘rin!` : `Siz ${r}-o‘rinni egalladingiz`),
    totalLine: (r, n) => `jami ball · ${n} kishidan ${r}-o‘rin`,
    thanks: "O‘ynaganingiz uchun rahmat!",
    questionShort: (n) => `${n}-savol`,
    typeYourAnswer: "Javobingizni yozing",
    send: "Yuborish",
    pickAll: "Barcha to‘g‘ri javoblarni tanlab, yuboring",
    sendPicked: (n) => (n === 0 ? "Kamida bittasini tanlang" : `${n} ta javobni yuborish`),
    yourAnswer: (text) => `Sizning javobingiz: ${text}`,
    voted: "Ovozingiz qabul qilindi!",
    pollThanks: "Ovoz berganingiz uchun rahmat — bu yerda noto‘g‘ri javob yo‘q.",
    acceptedAnswers: (text) => `To‘g‘ri javob: ${text}`,
  },

  export: {
    rank: "O‘rin",
    nickname: "Taxallus",
    totalScore: "Umumiy ball",
    correctAnswers: "To‘g‘ri javoblar",
    accuracy: "Aniqlik %",
    questionPoints: (i) => `${i}-savol ballari`,
    question: "Savol",
    correctAnswer: "To‘g‘ri javob",
    answered: "Javob berganlar",
    correct: "To‘g‘ri",
    correctPct: "To‘g‘ri %",
    noAnswer: "Javobsiz",
    type: "Turi",
    typedAnswers: "Yozilgan javoblar",
    resultsSheet: "Natijalar",
    questionsSheet: "Savollar",
  },

  templates: {
    // "Savol" in the first header cell lets the parser skip the header row.
    xlsxHeader: [
      "Savol",
      "A variant",
      "B variant",
      "C variant",
      "D variant",
      "To‘g‘ri (A/B/C/D)",
      "Vaqt (ixtiyoriy)",
      "Tur (ixtiyoriy)",
    ],
    sheet: "Savollar",
    txt: `2 + 2 nechiga teng?
A) 3
*B) 4
C) 5
D) 6
Vaqt: 10

Qaysi sayyora “Qizil sayyora” deb ataladi?
A) Venera
B) Yupiter
C) Mars
D) Saturn
Javob: C
Vaqt: 20

O‘zbekistonning poytaxti qaysi shahar?
A) Samarqand
B) Toshkent
C) Buxoro
D) Xiva
Javob: B

Dengiz sathida suv 100 °C da qaynaydi.
Tur: tf
Javob: A

Qaysi sonlar tub sonlar?
*A) 2
B) 4
*C) 5
D) 9

Sizga qaysi fan ko‘proq yoqadi?
Tur: so‘rovnoma
A) Matematika
B) Fizika
C) Tasviriy san’at

Amir Temur qaysi shaharda tug‘ilgan?
Tur: yozma
Javob: Kesh | Shahrisabz
`,
    rows: [
      ["2 + 2 nechiga teng?", "3", "4", "5", "6", "B", 10, ""],
      ["Qaysi sayyora “Qizil sayyora” deb ataladi?", "Venera", "Yupiter", "Mars", "Saturn", "C", 20, ""],
      ["Dengiz sathida suv 100 °C da qaynaydi.", "To‘g‘ri", "Noto‘g‘ri", "", "", "A", "", "tf"],
      ["Qaysi sonlar tub sonlar?", "2", "4", "5", "9", "A, C", "", "multi"],
      ["Sizga qaysi fan ko‘proq yoqadi?", "Matematika", "Fizika", "Tasviriy san’at", "", "", "", "so‘rovnoma"],
      ["Amir Temur qaysi shaharda tug‘ilgan?", "", "", "", "", "Kesh | Shahrisabz", 30, "yozma"],
    ],
  },
};

/** Russian plural: 1 вопрос, 2 вопроса, 5 вопросов. */
function pluralRu(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
const questionsRu = (n: number) => `${n} ${pluralRu(n, "вопрос", "вопроса", "вопросов")}`;

const ru: Dict = {
  languageLabel: "Язык",

  home: {
    title: "Классная викторина",
    pinPlaceholder: "PIN-код игры",
    enter: "Войти",
    teacherLogin: "Вход для учителя",
  },

  login: {
    title: "Вход для учителя",
    subtitle: "Введите PIN администратора",
    placeholder: "PIN",
    wrongPin: "Неверный PIN. Попробуйте ещё раз!",
    tooShort: (n) =>
      `PIN должен быть не короче ${n} символов. Если ваш короче, задайте новый в Supabase (README, шаг 1.3).`,
    submit: "Войти",
  },

  common: {
    close: "Закрыть",
    cancel: "Отмена",
    allQuizzes: "Все викторины",
    seconds: (t) => `${t} с`,
    questionCount: (n) => questionsRu(n),
    preview: (n) => `Просмотр (${n})`,
    needFixing: (n) => `Нужно исправить: ${n}`,
    addToQuiz: (n) => `Добавить ${questionsRu(n)}`,
    reconnecting: "Переподключение…",
    pin: (p) => `PIN ${p}`,
  },

  list: {
    title: "Мои викторины",
    historyTitle: "Прошлые игры и результаты",
    history: "История",
    newQuiz: "Новая викторина",
    logout: "Выйти",
    search: "Поиск викторин…",
    emptyTitle: "Викторин пока нет",
    emptyText: "Создайте вручную или импортируйте файл .docx, .xlsx или .txt.",
    noMatch: (s) => `Ничего не найдено по запросу «${s}».`,
    addFirst: "Сначала добавьте вопросы",
    startTitle: "Начать игру в классе",
    start: "Начать игру",
    edit: "Редактировать",
    duplicate: "Копировать",
    pastSessions: "Прошлые игры",
    delete: "Удалить",
    copySuffix: " (копия)",
    copyFailed: "Не удалось скопировать викторину",
    confirmDelete: (title) => `Удалить «${title}» со всеми вопросами и прошлыми играми? Это нельзя отменить.`,
  },

  history: {
    status: { waiting: "Лобби открыто", inProgress: "Идёт игра", finished: "Завершена", homeworkOpen: "Домашнее · открыто" },
    title: "Прошлые игры",
    only: "Только",
    showAll: "показать все викторины",
    subtitle: "Скачайте результаты снова, вернитесь к игре или удалите старые.",
    emptyTitle: "Игр пока нет",
    emptyText: "Начните игру из списка викторин.",
    deletedQuiz: "Удалённая викторина",
    openPodium: "Открыть пьедестал",
    continueHosting: "Продолжить игру",
    podium: "Пьедестал",
    resume: "Продолжить",
    downloadCsv: "Скачать CSV",
    downloadExcel: "Скачать Excel",
    deleteSession: "Удалить игру",
    confirmDelete: (pin) => `Удалить игру с PIN ${pin} и все ответы игроков? Это нельзя отменить.`,
    showMore: "Показать ещё",
  },

  homework: {
    assign: "Домашнее задание",
    assignTitle: "Задать как домашнее задание",
    assignText:
      "Ученики проходят викторину на своих телефонах в своём темпе до срока сдачи. У каждого вопроса есть таймер, и перезагрузка страницы его не сбрасывает.",
    deadline: "Срок сдачи",
    deadlinePast: "Выберите срок в будущем.",
    create: "Задать",
    badge: "Домашнее задание",
    share: "Поделитесь с классом",
    shareText: "Ученики открывают ссылку или сканируют код и вводят имя.",
    copyLink: "Скопировать ссылку",
    copied: "Скопировано!",
    due: (date) => `Срок: ${date}`,
    closed: "Закрыто",
    closeNow: "Закрыть сейчас",
    confirmClose: "Закрыть домашнее задание сейчас? Ученики больше не смогут отвечать.",
    extend: "+1 день",
    summary: (joined, finished) => `Присоединились: ${joined} · Завершили: ${finished}`,
    student: "Ученик",
    progress: "Прогресс",
    correct: "Верно",
    score: "Баллы",
    state: "Статус",
    stateDone: "Завершил",
    stateWorking: "В процессе",
    stateNotStarted: "Не начал",
    empty: "Пока никто не присоединился. Поделитесь ссылкой выше.",
    intro: (n) => `Домашнее задание · ${questionsRu(n)}`,
    introText: "У каждого вопроса есть таймер. После начала он идёт, даже если закрыть страницу.",
    start: "Начать",
    next: "Следующий вопрос",
    finish: "Мой результат",
    questionOf: (i, n) => `Вопрос ${i} из ${n}`,
    timeUp: "Время вышло — этот вопрос засчитан без ответа.",
    doneTitle: "Готово!",
    doneText: "Ваши ответы сохранены. Место ещё может измениться, пока одноклассники проходят задание.",
    closedTitle: "Это домашнее задание закрыто",
    closedText: "Учитель закрыл его или срок сдачи прошёл.",
  },

  editor: {
    loadFailed: "Не удалось загрузить викторину",
    needTitle: "Дайте викторине название.",
    needQuestion: "Добавьте хотя бы один вопрос.",
    needsFixing: (n, more) => `Вопрос ${n} нужно исправить${more > 0 ? ` (и ещё ${more})` : ""}.`,
    saveFailed: "Не удалось сохранить",
    quizIsLive:
      "Эта викторина сейчас идёт или задана как открытое домашнее задание. Сначала завершите игру или закройте задание, затем редактируйте.",
    editTitle: "Редактирование викторины",
    newTitle: "Новая викторина",
    titlePlaceholder: "Название викторины",
    descriptionPlaceholder: "Описание (необязательно)",
    draftFound: (n) => `У вас есть несохранённый черновик этой викторины (${questionsRu(n)}).`,
    restore: "Восстановить черновик",
    discard: "Удалить",
    questions: (n) => `Вопросы (${n})`,
    collapseAll: "Свернуть все",
    expandAll: "Развернуть все",
    generateAi: "Создать с помощью ИИ",
    import: "Вставить / импорт",
    setAllTimes: "Время для всех вопросов:",
    addQuestion: "Добавить вопрос",
    save: "Сохранить викторину",
  },

  card: {
    empty: "Пустой вопрос",
    hasImage: "Есть картинка",
    fix: "Исправить",
    duplicate: "Копировать вопрос",
    remove: "Удалить вопрос",
    correct: (l) => `Верно: ${l}`,
    pickCorrect: "Отметьте правильный ответ",
    moveUp: "Выше",
    moveDown: "Ниже",
    collapse: "Свернуть",
    questionPlaceholder: "Введите вопрос…  (Enter → следующее поле)",
    imageAlt: "Картинка к вопросу",
    replaceImage: "Заменить картинку",
    removeImage: "Удалить картинку",
    addingImage: "Добавляем картинку…",
    addImage: "Добавить картинку (необязательно) — нажмите, перетащите или вставьте",
    imageFailed: "Не удалось добавить картинку.",
    option: (l) => `Вариант ${l}`,
    markCorrectTitle: (n) => `Отметить как верный (Alt+${n})`,
    markCorrectAria: (l) => `Отметить вариант ${l} как верный`,
    correctBadge: "Верно",
    shortcuts: "Enter: следующее поле · Ctrl+Enter: новый вопрос · Alt+1–4: верный ответ",
    drag: "Перетащите, чтобы изменить порядок",
    typeLabel: "Тип вопроса",
    types: {
      quiz: "Тест",
      true_false: "Верно / Неверно",
      multi: "Несколько ответов",
      poll: "Опрос",
      type_answer: "Ввод ответа",
    },
    tfTrue: "Верно",
    tfFalse: "Неверно",
    pickCorrectMulti: "Отметьте все правильные ответы",
    addOption: "Добавить вариант",
    removeOption: (l) => `Удалить вариант ${l}`,
    pollNote: "Опрос: нет правильного ответа и баллов — класс просто голосует.",
    multiNote: "Чтобы получить баллы, нужно выбрать ровно все правильные варианты.",
    typeAnswerNote:
      "Ученики вводят ответ сами. Любой из этих вариантов засчитывается; регистр, лишние пробелы, вид апострофа и точка в конце не учитываются.",
    answerPlaceholder: (n) => `Принимаемый ответ ${n}`,
    addAnswer: "Добавить ещё одно написание",
    removeAnswer: "Удалить этот ответ",
    errors: {
      question: "Текст вопроса пуст",
      option: (l) => `Вариант ${l} пуст`,
      correct: "Отметьте правильный ответ",
      correctMulti: "Отметьте хотя бы один правильный ответ",
      answers: "Добавьте хотя бы один принимаемый ответ",
    },
  },

  import: {
    noQuestionsText: "Вопросы не найдены. Каждый вопрос — строка текста, а затем строки A) B) C) D).",
    noQuestionsFile: "Вопросы не найдены. Проверьте формат ниже или скачайте шаблон.",
    parseFailed: "Не удалось прочитать файл",
    title: "Импорт вопросов",
    subtitle: "Вставьте текст или загрузите .docx / .xlsx / .txt",
    pasteLabel: "Вставьте вопросы",
    pastePlaceholder:
      "1. Сколько будет 2 + 2?\nA) 3\n*B) 4\nC) 5\nD) 6\n\n2. Столица Франции?\nA) Рим\nB) Париж\nC) Мадрид\nD) Берлин\nОтвет: B",
    pasteHint: (
      <>
        Скопируйте из Word / Telegram. Отметьте верный ответ так: <code>*B)</code> или строкой{" "}
        <code>Ответ: B</code>.
      </>
    ),
    preview: "Просмотр",
    drop: "Перетащите файл сюда или нажмите, чтобы выбрать",
    templates: "Шаблоны:",
    formats: "Поддерживаемые форматы",
    formatTxt: (
      <>
        <b>.txt / .docx</b> — строка вопроса, затем 2–4 строки <code>A)</code> <code>B)</code> <code>C)</code>{" "}
        <code>D)</code> (можно и <code>А) Б) В) Г)</code>). Верный ответ: <code>*B) текст</code> или строка{" "}
        <code>Ответ: B</code> (несколько: <code>Ответ: A, C</code>). Необязательно: <code>Время: 30</code> и{" "}
        <code>Тип: tf / multi / опрос / текст</code>; для ввода ответа перечислите написания:{" "}
        <code>Ответ: Ташкент | Toshkent</code>.
      </>
    ),
    formatXlsx: (
      <>
        <b>.xlsx</b> — столбцы: Вопрос | Вариант A | Вариант B | Вариант C | Вариант D | Верный (A/B/C/D или
        &quot;A, C&quot;) | Время (необязательно) | Тип (необязательно: tf, multi, опрос, текст). Для ввода ответа
        укажите написания в столбце «Верный» через |. Время округляется до 10/20/30/45/60 с.
      </>
    ),
    previewHint: "Исправьте всё, что выглядит неверно, или удалите лишние вопросы.",
  },

  ai: {
    title: "Создать с помощью ИИ",
    subtitle: "Выберите настройки. Вы проверите каждый вопрос перед добавлением.",
    topic: "Тема",
    topicPlaceholder: "например: Дроби, Фотосинтез, Амир Темур",
    grade: "Класс / уровень (необязательно)",
    gradePlaceholder: "например: 7 класс, 1 курс университета",
    count: "Количество вопросов",
    difficulty: "Сложность",
    difficulties: { easy: "Лёгкая", medium: "Средняя", hard: "Сложная" },
    language: "Язык вопросов",
    time: "Время на вопрос",
    material: "Учебный материал (необязательно)",
    materialPlaceholder: "Вставьте абзац из учебника. ИИ будет спрашивать только по этому тексту.",
    loadFile: "Загрузить .docx / .txt",
    noText: "В этом файле нет текста.",
    readFailed: "Не удалось прочитать файл",
    longFile: (n) => `Файл длинный: будут использованы только первые ${n} символов.`,
    partial: (got, want) =>
      `ИИ составил ${got} пригодных вопросов из ${want}. Можно сгенерировать снова или добавить остальные вручную.`,
    noConnection: "Нет связи с сервером.",
    writing: "Составляем вопросы… (до минуты)",
    again: "Сгенерировать снова",
    generate: (n) => `Создать ${questionsRu(n)}`,
    reviewHint:
      "ИИ может ошибаться. Проверьте, что отмеченный ответ действительно верный, исправьте или удалите сомнительное.",
    model: "Модель ИИ",
    tiers: { cheap: "Дешёвая", balanced: "Сбалансированная", best: "Лучшее качество" },
    reasoning: "Размышление",
    reasoningModes: { auto: "Авто", on: "Вкл", off: "Выкл" },
    reasoningHints: {
      auto: "Выключено, если дан учебный материал; включено, если только тема.",
      on: "Точнее факты, но дольше и дороже.",
      off: "Быстрее и дешевле; больше фактических ошибок, если дана только тема.",
    },
    restored: "Восстановлены вопросы из последней генерации.",
    discard: "Удалить",
    errors: {
      unauthorized: "Сессия администратора истекла. Выйдите и войдите снова.",
      invalid_request: "Некоторые настройки неверны. Проверьте форму и попробуйте снова.",
      ai_not_configured: "ИИ не настроен: добавьте OPENROUTER_API_KEY в .env.local и перезапустите сервер.",
      ai_auth: "OpenRouter отклонил ключ API. Проверьте OPENROUTER_API_KEY.",
      ai_no_credits: "Баланс OpenRouter пуст. Пополните его на openrouter.ai.",
      ai_rate_limited: "Слишком много запросов к ИИ. Подождите минуту и попробуйте снова.",
      ai_timeout: "ИИ отвечал слишком долго. Попробуйте меньше вопросов.",
      ai_bad_output: "ИИ вернул вопросы в неверном формате. Попробуйте снова.",
      ai_failed: "Запрос к ИИ не удался. Попробуйте чуть позже.",
      ai_model_unavailable: "Эта модель сейчас недоступна. Выберите другую.",
    },
  },

  libErrors: {
    unsupported_quiz_file: "Неподдерживаемый тип файла. Используйте .txt, .docx или .xlsx",
    unsupported_lesson_file: "Неподдерживаемый тип файла. Используйте .txt или .docx",
    read_failed: "Не удалось прочитать файл",
    not_image: "Выберите файл изображения.",
    image_unreadable: "Не удалось открыть это изображение.",
    image_too_large: "Изображение слишком большое.",
  },

  host: {
    notFound: "Игра не найдена.",
    backToDashboard: "В панель управления",
    noQuestion: (n) => `В этой викторине нет вопроса №${n}.`,
    leave: "Выйти с экрана ведущего",
    mute: "Выключить звуки",
    unmute: "Включить звуки",
    soundOn: "Звук вкл",
    soundOff: "Звук выкл",
    enterFullscreen: "Во весь экран",
    exitFullscreen: "Выйти из полноэкранного режима",
  },

  lobby: {
    scan: "Отсканируйте QR или откройте",
    joinPin: "PIN для входа",
    waiting: "Ждём игроков…",
    inLobby: "игроков в лобби",
    start: "Начать викторину",
    kickConfirm: (name) => `Удалить «${name}» из игры?`,
    kick: (name) => `Удалить ${name}`,
  },

  question: {
    answered: "ответили",
    endNowTitle: "Остановить таймер и показать результаты",
    endNow: "Показать результаты",
    hintMulti: "Верных ответов может быть несколько — выберите все!",
    hintPoll: "Опрос — неверных ответов нет, просто голосуйте",
    hintTrueFalse: "Верно или неверно?",
    typeOnPhone: "Введите ответ на телефоне",
  },

  result: {
    questionOf: (i, n) => `Вопрос ${i} из ${n}`,
    answers: "Ответы",
    correct: "верно",
    leaderboard: "Рейтинг",
    top5: "Топ-5",
    showAll: (n) => `Показать всех (${n})`,
    streak: (n) => `${n} верных подряд`,
    noAnswer: "нет ответа",
    voted: "проголосовал",
    votes: "Голоса",
    typedAnswers: "Что ответил класс",
    noTyped: "Никто не ввёл ответ",
    finish: "Завершить викторину",
    next: "Следующий вопрос",
  },

  podium: {
    title: "Итоги",
    exportCsv: "Экспорт CSV",
    exportExcel: "Экспорт Excel",
    dashboard: "Панель управления",
  },

  play: {
    title: "Войти в игру",
    pinPlaceholder: "PIN-код игры",
    nickname: "Имя",
    needNickname: "Сначала введите имя!",
    notFound: "Игра не найдена. Проверьте PIN.",
    alreadyFinished: "Эта игра уже завершена.",
    nicknameTaken: "Это имя занято — выберите другое!",
    sessionFull: "В этой игре нет свободных мест.",
    joinFailed: "Не удалось войти. Попробуйте ещё раз.",
    sendFailed: "Не отправилось — нажмите ещё раз!",
    leftTitle: "Вы вышли из игры",
    leftText: "Отсканируйте QR-код снова, чтобы вернуться.",
    joinAnother: "Войти в другую игру",
    youreIn: "Вы в игре!",
    watch: "Смотрите на большой экран",
    playersInLobby: (n) => `${n} ${pluralRu(n, "игрок", "игрока", "игроков")} в лобби`,
    sending: "Отправляем…",
    submitted: "Ответ отправлен!",
    waitingOthers: "Ждём остальных…",
    tooLate: "Слишком поздно!",
    timesUp: "Время вышло!",
    waitingResults: "Ждём результатов…",
    noAnswer: "Нет ответа",
    correct: "Верно!",
    incorrect: "Неверно",
    points: (n) => `+${n} ${pluralRu(n, "балл", "балла", "баллов")}`,
    correctAnswerText: (text) => `Правильный ответ — ${text}`,
    streak: (n) => `${n} подряд!`,
    place: (r) => `Вы на ${r}-м месте!`,
    scoreLine: (score, r, n) => `${score} баллов · ${r} из ${n}`,
    finishedTitle: (r) => (r <= 3 ? `${r}-е место!` : `Ваше место: ${r}`),
    totalLine: (r, n) => `всего баллов · ${r} из ${n}`,
    thanks: "Спасибо за игру!",
    questionShort: (n) => `В${n}`,
    typeYourAnswer: "Введите ответ",
    send: "Отправить",
    pickAll: "Выберите все верные ответы и отправьте",
    sendPicked: (n) => (n === 0 ? "Выберите хотя бы один" : `Отправить (${n})`),
    yourAnswer: (text) => `Ваш ответ: ${text}`,
    voted: "Голос учтён!",
    pollThanks: "Спасибо за голос — здесь нет неверных ответов.",
    acceptedAnswers: (text) => `Принимались: ${text}`,
  },

  export: {
    rank: "Место",
    nickname: "Имя",
    totalScore: "Всего баллов",
    correctAnswers: "Верных ответов",
    accuracy: "Точность %",
    questionPoints: (i) => `Баллы за вопрос ${i}`,
    question: "Вопрос",
    correctAnswer: "Правильный ответ",
    answered: "Ответили",
    correct: "Верно",
    correctPct: "Верно %",
    noAnswer: "Без ответа",
    type: "Тип",
    typedAnswers: "Введённые ответы",
    resultsSheet: "Результаты",
    questionsSheet: "Вопросы",
  },

  templates: {
    // "Вопрос" in the first header cell lets the parser skip the header row.
    xlsxHeader: [
      "Вопрос",
      "Вариант A",
      "Вариант B",
      "Вариант C",
      "Вариант D",
      "Верный (A/B/C/D)",
      "Время (необязательно)",
      "Тип (необязательно)",
    ],
    sheet: "Вопросы",
    txt: `Сколько будет 2 + 2?
A) 3
*B) 4
C) 5
D) 6
Время: 10

Какую планету называют Красной?
A) Венера
B) Юпитер
C) Марс
D) Сатурн
Ответ: C
Время: 20

Столица Узбекистана?
A) Самарканд
B) Ташкент
C) Бухара
D) Хива
Ответ: B

Вода кипит при 100 °C на уровне моря.
Тип: tf
Ответ: A

Какие числа простые?
*A) 2
B) 4
*C) 5
D) 9

Какой предмет вам нравится больше всего?
Тип: опрос
A) Математика
B) Физика
C) Рисование

В каком городе родился Амир Темур?
Тип: текст
Ответ: Кеш | Шахрисабз
`,
    rows: [
      ["Сколько будет 2 + 2?", "3", "4", "5", "6", "B", 10, ""],
      ["Какую планету называют Красной?", "Венера", "Юпитер", "Марс", "Сатурн", "C", 20, ""],
      ["Вода кипит при 100 °C на уровне моря.", "Верно", "Неверно", "", "", "A", "", "tf"],
      ["Какие числа простые?", "2", "4", "5", "9", "A, C", "", "multi"],
      ["Какой предмет вам нравится больше всего?", "Математика", "Физика", "Рисование", "", "", "", "опрос"],
      ["В каком городе родился Амир Темур?", "", "", "", "", "Кеш | Шахрисабз", 30, "текст"],
    ],
  },
};

export const DICTS: Record<Lang, Dict> = { en, uz, ru };
