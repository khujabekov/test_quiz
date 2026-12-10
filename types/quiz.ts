// Domain types mirroring supabase/migrations/001_init.sql

export type SessionStatus =
  | "waiting"
  | "question_active"
  | "question_result"
  | "finished";

/** Exactly four answer options. */
export type QuestionOptions = [string, string, string, string];
export type OptionIndex = 0 | 1 | 2 | 3;

export type Quiz = {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
}

export type Question = {
  id: string;
  quiz_id: string;
  question_text: string;
  options: QuestionOptions;
  correct_option_index: OptionIndex;
  time_limit: number;
  order_index: number;
  /** Optional picture: a data:image/... URL (resized in the editor) or https URL. */
  image_url: string | null;
}

export type Session = {
  id: string;
  quiz_id: string;
  pin_code: string;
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
  joined_at: string;
}

export type Answer = {
  id: string;
  session_id: string;
  participant_id: string;
  question_id: string;
  selected_option_index: OptionIndex;
  is_correct: boolean;
  points_earned: number;
  answered_at: string;
}

/**
 * Row of the player-safe `session_questions` view.
 * `correct_option_index` is null until the teacher reveals the result.
 */
export type SessionQuestion = Omit<Question, "correct_option_index"> & {
  session_id: string;
  correct_option_index: OptionIndex | null;
}

/** A player's own answer; is_correct/points are null while the question is still active. */
export type MyAnswer = {
  selected_option_index: number;
  is_correct: boolean | null;
  points_earned: number | null;
};

/** Return value of the `submit_answer` RPC. */
export type SubmitAnswerResult = {
  is_correct: boolean;
  points_earned: number;
  new_score: number;
  new_streak: number;
}

// ---- Insert shapes -------------------------------------------------------

export type QuizInsert = Pick<Quiz, "title"> & Partial<Pick<Quiz, "id" | "description">>;
export type QuestionInsert = Omit<Question, "id" | "time_limit" | "image_url"> &
  Partial<Pick<Question, "id" | "time_limit" | "image_url">>;
export type SessionInsert = Pick<Session, "quiz_id"> &
  Partial<Omit<Session, "quiz_id" | "created_at">>;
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
        Args: { p_participant_id: string; p_selected_option_index: number };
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
        Args: { p_participant_id: string; p_question_id: string };
        Returns: MyAnswer[];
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
