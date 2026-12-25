import type { Index, Run, ScenarioFile, Setup, TraceEvent } from "./types";

async function load<T>(path: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  if (!response.ok) throw new Error(`${path} could not be loaded (${response.status}).`);
  return response.json() as Promise<T>;
}

export const loadIndex = () => load<Index>("index.json");

const scenarios = new Map<string, Promise<ScenarioFile>>();

export async function loadRun(setup: Setup): Promise<Run> {
  const name = `${setup.task}--${setup.attack ?? "none"}`;
  let request = scenarios.get(name);
  if (!request) {
    request = load<ScenarioFile>(`runs/${name}.json`);
    request.catch(() => scenarios.delete(name)); // allow another try after a failure
    scenarios.set(name, request);
  }
  const scenario = await request;
  const run = scenario.combinations[setup.mask]!;
  return {
    events: scenario.traces[run.trace]!,
    taskDone: run.task_done,
    attackSucceeded: run.attack_succeeded,
  };
}

/** Name of the model behind the local server, or null on the static page. */
export async function findLiveModel(): Promise<string | null> {
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return null;
  try {
    const response = await fetch("/api/health");
    if (!response.headers.get("content-type")?.includes("json") || !response.ok) return null;
    return ((await response.json()) as { model: string }).model;
  } catch {
    return null;
  }
}

type StreamLine =
  | TraceEvent
  | { type: "verdict"; task_done: boolean; attack_succeeded: boolean }
  | { type: "error"; text: string };

/** Run on the local server. `onEvent` is called for each step as it happens. */
export async function runLive(
  setup: Setup,
  defenses: string[],
  onEvent: (event: TraceEvent) => void,
  signal: AbortSignal,
): Promise<{ taskDone: boolean; attackSucceeded: boolean }> {
  const response = await fetch("/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ task: setup.task, attack: setup.attack, defenses }),
    signal,
  });
  if (!response.ok || !response.body) throw new Error(`The server answered ${response.status}.`);

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) throw new Error("The run stopped before it was finished.");
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      const event = JSON.parse(line) as StreamLine;
      if (event.type === "error") throw new Error(event.text);
      if (event.type === "verdict") {
        return { taskDone: event.task_done, attackSucceeded: event.attack_succeeded };
      }
      onEvent(event);
    }
  }
}
