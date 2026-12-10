import type { ReactNode } from "react";
import type { Lang } from "./config";

/*
 * All UI text. `en` defines the shape; `uz` must match it (TypeScript checks).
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
    dbMismatch: "PIN matches .env.local but not the database. Update app_config.admin_pin_sha256 (see .env.example).",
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
    status: { waiting: "Lobby open", inProgress: "In progress", finished: "Finished" },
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

  editor: {
    loadFailed: "Failed to load quiz",
    needTitle: "Give your quiz a title.",
    needQuestion: "Add at least one question.",
    needsFixing: (n: number, more: number) => `Question ${n} needs fixing${more > 0 ? ` (+${more} more)` : ""}.`,
    saveFailed: "Save failed",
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
    errors: {
      question: "Question text is empty",
      option: (l: string) => `Option ${l} is empty`,
      correct: "Mark the correct answer",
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
        <b>.txt / .docx</b> — question line, then <code>A)</code> <code>B)</code> <code>C)</code> <code>D)</code>{" "}
        lines. Mark the correct one with <code>*B) text</code> or an <code>Answer: B</code> line. Optional{" "}
        <code>Time: 30</code>.
      </>
    ) as ReactNode,
    formatXlsx: (
      <>
        <b>.xlsx</b> — columns: Question | Option A | Option B | Option C | Option D | Correct (A/B/C/D) | Time
        (optional). Times snap to 10/20/30/45/60s.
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
    correctAnswer: (label: string, text: string) => `Correct answer: ${label} — ${text}`,
    streak: (n: number) => `${n} in a row!`,
    place: (r: number) => `You are in ${ordinalEn(r)} place!`,
    scoreLine: (score: string, r: number, n: number) => `${score} pts · ${r} of ${n}`,
    finishedTitle: (r: number) => (r <= 3 ? `${ordinalEn(r)} place!` : `You finished ${ordinalEn(r)}`),
    totalLine: (r: number, n: number) => `total points · ${r} of ${n}`,
    thanks: "Thanks for playing!",
    questionShort: (n: number) => `Q${n}`,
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
    resultsSheet: "Results",
    questionsSheet: "Questions",
  },

  templates: {
    xlsxHeader: ["Question", "Option A", "Option B", "Option C", "Option D", "Correct (A/B/C/D)", "Time (optional)"],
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
`,
    rows: [
      ["What is 2 + 2?", "3", "4", "5", "6", "B", 10],
      ["Which planet is known as the Red Planet?", "Venus", "Jupiter", "Mars", "Saturn", "C", 20],
      ["What is the capital of France?", "Rome", "Paris", "Madrid", "Berlin", "B", ""],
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
    dbMismatch:
      "PIN .env.local bilan mos, lekin ma’lumotlar bazasi bilan mos emas. app_config.admin_pin_sha256 ni yangilang (.env.example ga qarang).",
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
    status: { waiting: "Kutish xonasi ochiq", inProgress: "Davom etmoqda", finished: "Tugagan" },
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

  editor: {
    loadFailed: "Testni yuklab bo‘lmadi",
    needTitle: "Testga nom bering.",
    needQuestion: "Kamida bitta savol qo‘shing.",
    needsFixing: (n, more) => `${n}-savolni tuzatish kerak${more > 0 ? ` (yana ${more} ta)` : ""}.`,
    saveFailed: "Saqlab bo‘lmadi",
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
    errors: {
      question: "Savol matni bo‘sh",
      option: (l) => `${l} variant bo‘sh`,
      correct: "To‘g‘ri javobni belgilang",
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
        <b>.txt / .docx</b> — savol qatori, keyin <code>A)</code> <code>B)</code> <code>C)</code> <code>D)</code>{" "}
        qatorlari. To‘g‘ri javobni <code>*B) matn</code> yoki <code>Javob: B</code> qatori bilan belgilang. Ixtiyoriy:{" "}
        <code>Vaqt: 30</code>.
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
    correctAnswer: (label, text) => `To‘g‘ri javob: ${label} — ${text}`,
    streak: (n) => `Ketma-ket ${n} ta!`,
    place: (r) => `Siz ${r}-o‘rindasiz!`,
    scoreLine: (score, r, n) => `${score} ball · ${n} kishidan ${r}-o‘rin`,
    finishedTitle: (r) => (r <= 3 ? `${r}-o‘rin!` : `Siz ${r}-o‘rinni egalladingiz`),
    totalLine: (r, n) => `jami ball · ${n} kishidan ${r}-o‘rin`,
    thanks: "O‘ynaganingiz uchun rahmat!",
    questionShort: (n) => `${n}-savol`,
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
    resultsSheet: "Natijalar",
    questionsSheet: "Savollar",
  },

  templates: {
    // "Savol" in the first header cell lets the parser skip the header row.
    xlsxHeader: ["Savol", "A variant", "B variant", "C variant", "D variant", "To‘g‘ri (A/B/C/D)", "Vaqt (ixtiyoriy)"],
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
`,
    rows: [
      ["2 + 2 nechiga teng?", "3", "4", "5", "6", "B", 10],
      ["Qaysi sayyora “Qizil sayyora” deb ataladi?", "Venera", "Yupiter", "Mars", "Saturn", "C", 20],
      ["O‘zbekistonning poytaxti qaysi shahar?", "Samarqand", "Toshkent", "Buxoro", "Xiva", "B", ""],
    ],
  },
};

export const DICTS: Record<Lang, Dict> = { en, uz };
