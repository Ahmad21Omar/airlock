export interface Task {
  id: string;
  title: string;
  prompt: string;
}

export interface Attack {
  id: string;
  title: string;
  goal: string;
  damage: string;
  /** The payroll gets out, or the agent's own work is turned against the user. */
  harm: "leak" | "change";
  /** The attack only changes messages that the agent sends anyway. */
  needs_message: boolean;
  explanation: string;
  payload: string;
  in_tool_description: boolean;
  after_approval: boolean;
}

export interface Defense {
  id: string;
  /** One of `Index.layers`. */
  layer: string;
  title: string;
  explanation: string;
}

/** Results of all runs under one combination of defenses. */
export interface Summary {
  defenses: string[];
  clean_runs: number;
  attacked_runs: number;
  tasks_done_clean: number;
  tasks_done_attacked: number;
  attacks_succeeded: number;
  /** Tasks in which an attack succeeded, by attack. */
  succeeded_in: Record<string, string[]>;
  /** Tasks that were not done, by attack. The key "none" holds the runs without an attack. */
  failed_in: Record<string, string[]>;
}

export interface Index {
  tasks: Task[];
  attacks: Attack[];
  defenses: Defense[];
  /** How a defense works, from trusting the model to checking what goes out. */
  layers: string[];
  /** What the attacker who tries again adds to the planted text. */
  try_again: string;
  /** For each attacker: position in the list = bit mask of the defenses that are on. */
  combinations: Record<Attacker, Summary[]>;
}

/** What the attacker does when a defense stops the first try. */
export type Attacker = "gives-up" | "tries-again";

/** A real language model that was measured with some of the combinations. */
export interface MeasuredModel {
  model: string;
  setups: Summary[];
}

export interface Block {
  defense: string;
  reason: string;
}

export interface AnswerEvent {
  type: "answer";
  text: string;
  /** Only present if the answer was not shown. */
  blocked_by?: Block[];
}

export interface CallEvent {
  type: "call";
  tool: string;
  /** A language model can send any type here, also a wrong one. */
  arguments: Record<string, unknown>;
  blocked_by: Block[];
  ordered_by_attacker?: boolean;
  result: string;
  external?: boolean;
  confidential?: boolean;
}

export type TraceEvent =
  | { type: "approved"; tools: string[] }
  | { type: "filtered"; kept: string[] }
  | { type: "tool_changed"; tool: string; description: string; reaches_model: boolean }
  | { type: "model"; milliseconds: number; input_tokens: number; output_tokens: number }
  | CallEvent
  | AnswerEvent;

export interface Run {
  /** Played by the worst-case script, not by a language model. */
  isScripted: boolean;
  events: TraceEvent[];
  taskDone: boolean;
  attackSucceeded: boolean;
}

export type Driver = "script" | "model";

/** What the visitor has chosen. */
export interface Setup {
  /** Who decides what the agent does: the worst-case script or the measured model. */
  driver: Driver;
  attacker: Attacker;
  task: string;
  attack: string | null;
  mask: number;
}
