export type Kind = "general" | "mill";

export type Schedule =
  | { type: "tap" }
  | { type: "hourly"; from: string; to: string; days?: number[] } // "08:00".."20:00" IST, both ends included
  | { type: "daily"; at: string; days?: number[] } // days: 0 is Sunday, none means every day
  | { type: "once"; atMs: number };

export interface Person {
  id: string;
  owner: string;
  name: string; // may be empty: a number is enough to call
  phone: string; // 10 digits
  role: string;
  asker: string;
  kind: Kind;
  questions: string[];
  schedule: Schedule;
  schedule_on: boolean;
  schedule_set_at: number;
  created_at: number;
}

export type CallStatus =
  | "waiting" // retry booked for run_at
  | "starting" // claimed, the calling service has not replied yet
  | "calling" // the calling service accepted it
  | "done"
  | "no_answer"
  | "failed"
  | "lost" // we never heard back
  | "cancelled";

export type Severity = "ok" | "unclear" | "problem" | "emergency";

/** What the voice agent reports, the same shape for every calling service. */
export interface Extracted {
  summary?: string;
  answers?: string[];
  clear?: boolean;
  theirWords?: string;
  /** The reply changed the plan instead of answering: "maal kal hi bhej diya tha". */
  situation?: string;
  hasProblem?: boolean;
  problem?: string;
  safety?: boolean;
  message?: string;
  millRunning?: boolean | null;
  piecesTotal?: number | null;
  piecesHour?: number | null;
  size?: string;
  loading?: string;
}

export interface Line { who: "ai" | "them"; text: string }

export type Outcome =
  | { state: "running"; stage?: "ringing" | "talking" }
  | { state: "finalizing" } // call over, answers still being written
  | {
      state: "ended";
      result: "answered" | "busy_person" | "wrong_person" | "voicemail" | "no_answer" | "busy" | "failed";
      extracted: Extracted;
      transcript: Line[];
      seconds?: number | null;
      error?: string;
    };

export interface Answer { q: string; a: string }

export interface Result {
  headline: string;
  severity: Severity;
  answers: Answer[];
  notes: string[];
  total?: number | null; // mill: pieces since morning
  delta?: number | null; // mill: change since the last call today
  transcript: Line[];
  seconds?: number | null;
}

export interface Call {
  id: string;
  person_id: string;
  source: "tap" | "schedule" | "retry";
  slot_key: string | null;
  slot_at: number | null;
  attempt: number;
  status: CallStatus;
  provider: string;
  provider_id: string | null;
  stage: string | null;
  run_at: number | null;
  created_at: number;
  started_at: number | null;
  finalizing_at: number | null;
  finished_at: number | null;
  error: string | null;
  result: Result | null;
}

/** What the screens get: the phone number is masked, everything else is as saved. */
export interface PersonView extends Omit<Person, "phone" | "owner"> {
  phoneMasked: string;
  active: Call | null;
  last: Call | null;
  retryAt: number | null;
  nextAt: number | null;
}
