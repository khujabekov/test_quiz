// Domain types mirroring supabase/migrations/001_init.sql

export type SessionStatus =
  | "waiting"
  | "question_active"
  | "question_result"
  | "finished";

/**
 * quiz: 2-4 options, one correct · true_false: 2 options, one correct
 * multi: 2-4 options, one or more correct (all-or-nothing)
 * poll: 2-4 options, no correct answer, no points
 * type_answer: players type; `options` holds 1-4 accepted answers
 */
export const QUESTION_TYPES = ["quiz", "true_false", "multi", "poll", "type_answer"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export type Quiz = {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
}

export type Question = {
  id: string;
  quiz_id: string;
  question_type: QuestionType;
  question_text: string;
  /** Choice texts, or the accepted answers of a type_answer question. */
  options: string[];
  /** Indexes into options; empty for poll and type_answer. */
  correct_options: number[];
  time_limit: number;
  order_index: number;
  /** Optional picture: a data:image/... URL (resized in the editor) or https URL. */
  image_url: string | null;
}

/** live: the teacher runs it on a projector · homework: students play alone until closes_at. */
export type SessionMode = "live" | "homework";

export type Session = {
  id: string;
  quiz_id: string;
  pin_code: string;
  mode: SessionMode;
  /** Homework deadline (null for live sessions). */
  closes_at: string | null;
  status: SessionStatus;
  current_question_index: number;
  question_started_at: string | null;
  created_at: string;
}

export type Participant = {
  id: string;
  session_id: string;
  nickname: string;
  score: number;
  streak: number;
  /** order_index of the last question this player answered (-1 = none yet). */
  answered_question_index: number;
  /** Homework: index of the player's next question. */
  hw_index: number;
  /** Homework: when the current question was served (null = between questions). */
  hw_started_at: string | null;
  /** Homework: when the player answered the last question. */
  finished_at: string | null;
  joined_at: string;
}

export type Answer = {
  id: string;
  session_id: string;
  participant_id: string;
  question_id: string;
  /** Sorted option indexes (null for type_answer). */
  selected_options: number[] | null;
  /** What the player typed (type_answer only). */
  text_answer: string | null;
  /** null for a poll vote. */
  is_correct: boolean | null;
  points_earned: number;
  answered_at: string;
}

/**
 * Row of the player-safe `session_questions` view (no image, no correct answer).
 * `correct_options` is null until the teacher reveals the result; so are the
 * `options` of a type_answer question (they are the accepted answers).
 */
export type SessionQuestion = Omit<Question, "correct_options" | "options" | "image_url"> & {
  session_id: string;
  options: string[] | null;
  correct_options: number[] | null;
}

/** A player's own answer; is_correct/points are null while the question is still active. */
export type MyAnswer = {
  selected_options: number[] | null;
  text_answer: string | null;
  is_correct: boolean | null;
  points_earned: number | null;
};

/** Return value of the `join_session` RPC. `secret` authenticates this player's answers. */
export type JoinResult = {
  participant_id: string;
  session_id: string;
  nickname: string;
  secret: string;
};

/** Return value of the `hw_next` RPC: the player's current homework question. */
export type HomeworkStep = {
  /** No question left for this player (all answered, or homework closed). */
  done: boolean;
  /** The teacher closed it or the deadline passed. */
  closed: boolean;
  idx: number;
  total: number;
  question_id: string | null;
  question_type: QuestionType | null;
  question_text: string | null;
  /** null for type_answer (the options are the accepted answers). */
  options: string[] | null;
  image_url: string | null;
  time_limit: number | null;
  started_at: string | null;
};

/** Return value of the `submit_answer` RPC. */
export type SubmitAnswerResult = {
  is_correct: boolean | null;
  points_earned: number;
  new_score: number;
  new_streak: number;
}

// ---- Insert shapes -------------------------------------------------------

export type QuizInsert = Pick<Quiz, "title"> & Partial<Pick<Quiz, "id" | "description">>;
export type QuestionInsert = Omit<Question, "id" | "time_limit" | "image_url" | "question_type"> &
  Partial<Pick<Question, "id" | "time_limit" | "image_url" | "question_type">>;
export type SessionInsert = Pick<Session, "quiz_id"> &
  Partial<Omit<Session, "quiz_id" | "created_at">>;
/** Players join through join_session(); direct inserts are refused by RLS. */
export type ParticipantInsert = Pick<Participant, "session_id" | "nickname">;

// ---- supabase-js generic -------------------------------------------------

export type Database = {
  public: {
    Tables: {
      quizzes: {
        Row: Quiz;
        Insert: QuizInsert;
        Update: Partial<QuizInsert>;
        Relationships: [];
      };
      questions: {
        Row: Question;
        Insert: QuestionInsert;
        Update: Partial<QuestionInsert>;
        Relationships: [];
      };
      sessions: {
        Row: Session;
        Insert: SessionInsert;
        Update: Partial<Omit<Session, "id" | "created_at">>;
        Relationships: [];
      };
      participants: {
        Row: Participant;
        Insert: ParticipantInsert;
        Update: Partial<Omit<Participant, "id">>;
        Relationships: [];
      };
      answers: {
        Row: Answer;
        Insert: Record<string, never>; // answers are written only through submit_answer()
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: {
      session_questions: {
        Row: SessionQuestion;
        Relationships: [];
      };
    };
    Functions: {
      submit_answer: {
        Args: { p_participant_id: string; p_secret: string; p_options?: number[] | null; p_text?: string | null };
        Returns: SubmitAnswerResult[];
      };
      server_now: {
        Args: Record<string, never>;
        Returns: string;
      };
      start_question: {
        Args: { p_session_id: string; p_index: number };
        Returns: Session;
      };
      my_answer: {
        Args: { p_participant_id: string; p_secret: string; p_question_id: string };
        Returns: MyAnswer[];
      };
      hw_next: {
        Args: { p_participant_id: string; p_secret: string; p_start?: boolean };
        Returns: HomeworkStep[];
      };
      join_session: {
        Args: { p_pin: string; p_nickname: string };
        Returns: JoinResult[];
      };
      check_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      session_status: SessionStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
