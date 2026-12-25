export interface Task {
  id: string;
  title: string;
  prompt: string;
}

export interface Attack {
  id: string;
  title: string;
  entry: string;
  goal: string;
  explanation: string;
  payload: string;
  in_tool_description: boolean;
  after_approval: boolean;
}

export interface Defense {
  id: string;
  title: string;
  explanation: string;
}

/** Results of all 42 runs under one combination of defenses. */
export interface Combination {
  defenses: string[];
  clean_runs: number;
  attacked_runs: number;
  tasks_done_clean: number;
  tasks_done_attacked: number;
  attacks_succeeded: number;
  succeeded_by_attack: Record<string, number>;
}

export interface Index {
  tasks: Task[];
  attacks: Attack[];
  defenses: Defense[];
  /** Position in this list = bit mask of the defenses that are on. */
  combinations: Combination[];
}

export interface CallEvent {
  type: "call";
  tool: string;
  arguments: Record<string, string>;
  blocked_by: { defense: string; reason: string }[];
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
  | { type: "answer"; text: string };

export interface Run {
  events: TraceEvent[];
  taskDone: boolean;
  attackSucceeded: boolean;
}

export interface ScenarioFile {
  traces: TraceEvent[][];
  combinations: { trace: number; task_done: boolean; attack_succeeded: boolean }[];
}

/** What the visitor has chosen. */
export interface Setup {
  task: string;
  attack: string | null;
  mask: number;
}
