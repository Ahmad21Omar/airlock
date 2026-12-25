import type { Index, MeasuredModel, Run, Setup, Summary, TraceEvent } from "./types";

async function load<T>(path: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  if (!response.ok) throw new Error(`${path} could not be loaded (${response.status}).`);
  return response.json() as Promise<T>;
}

/** Load each file once. A failed file can be tried again. */
const files = new Map<string, Promise<unknown>>();
function loadOnce<T>(path: string): Promise<T> {
  let request = files.get(path);
  if (!request) {
    request = load<T>(path);
    request.catch(() => files.delete(path));
    files.set(path, request);
  }
  return request as Promise<T>;
}

export const loadIndex = () => loadOnce<Index>("index.json");
export const loadModels = () => loadOnce<MeasuredModel[]>("models.json");

interface Verdict {
  task_done: boolean;
  attack_succeeded: boolean;
}

/** All runs of the script for one task and attack. Equal traces are stored once. */
interface ScenarioFile {
  traces: TraceEvent[][];
  combinations: (Verdict & { trace: number })[];
}

/** All runs of a model: one entry for each measured setup, then by task and attack. */
type ModelFile = Record<string, Verdict & { events: TraceEvent[] }>[];

export async function loadRun(setup: Setup, model: MeasuredModel, summary: Summary): Promise<Run> {
  const name = `${setup.task}--${setup.attack ?? "none"}`;
  if (setup.driver === "model") {
    const setups = await loadOnce<ModelFile>(`models/${model.model}.json`);
    const run = setups[model.setups.indexOf(summary)]![name]!;
    return toRun(run.events, run, false);
  }
  const scenario = await loadOnce<ScenarioFile>(`runs/${setup.attacker}/${name}.json`);
  const run = scenario.combinations[setup.mask]!;
  return toRun(scenario.traces[run.trace]!, run, true);
}

export function toRun(events: TraceEvent[], verdict: Verdict, isScripted: boolean): Run {
  return {
    events,
    isScripted,
    taskDone: verdict.task_done,
    attackSucceeded: verdict.attack_succeeded,
  };
}

/** The name the server gives when it runs without a language model. */
export const SCRIPT = "worst-case agent";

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

type StreamLine = TraceEvent | ({ type: "verdict" } & Verdict) | { type: "error"; text: string };

/** Run on the local server. `onEvent` is called for each step as it happens. */
export async function runLive(
  setup: Setup,
  defenses: string[],
  onEvent: (event: TraceEvent) => void,
  signal: AbortSignal,
): Promise<Verdict> {
  const response = await fetch("/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      task: setup.task,
      attack: setup.attack,
      defenses,
      tries_again: setup.attacker === "tries-again",
    }),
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
      if (event.type === "verdict") return event;
      onEvent(event);
    }
  }
}
