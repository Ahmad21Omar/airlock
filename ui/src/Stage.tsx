import { useEffect, useRef, useState } from "react";
import { loadRun, runLive } from "./data";
import { isOn } from "./setup";
import { Trace } from "./Trace";
import type { Index, Run, Setup, TraceEvent } from "./types";

const REPLAY_STEP_MS = 900;

interface Props {
  index: Index;
  setup: Setup;
  liveModel: string | null;
}

export function Stage({ index, setup, liveModel }: Props) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Steps shown during a replay or live run. null means all of them. */
  const [shownSteps, setShownSteps] = useState<number | null>(null);
  const [liveEvents, setLiveEvents] = useState<TraceEvent[] | null>(null);
  const liveRun = useRef<AbortController | null>(null);

  useEffect(() => {
    let isCurrent = true;
    liveRun.current?.abort();
    setLiveEvents(null);
    setShownSteps(null);
    setError(null);
    loadRun(setup).then(
      (loaded) => isCurrent && setRun(loaded),
      (reason: Error) => isCurrent && setError(reason.message),
    );
    return () => {
      isCurrent = false;
    };
  }, [setup]);

  const total = run?.events.length ?? 0;
  useEffect(() => {
    if (shownSteps === null) return;
    const timer = setTimeout(
      () => setShownSteps(shownSteps + 1 >= total ? null : shownSteps + 1),
      REPLAY_STEP_MS,
    );
    return () => clearTimeout(timer);
  }, [shownSteps, total]);

  const startLiveRun = async () => {
    liveRun.current?.abort();
    const controller = new AbortController();
    liveRun.current = controller;
    const events: TraceEvent[] = [];
    setError(null);
    setShownSteps(null);
    setLiveEvents([]);
    try {
      const defenses = index.defenses.filter((_, position) => isOn(setup.mask, position));
      const verdict = await runLive(
        setup,
        defenses.map((defense) => defense.id),
        (event) => {
          events.push(event);
          setLiveEvents([...events]);
        },
        controller.signal,
      );
      setRun({ events, ...verdict });
      setLiveEvents(null);
    } catch (reason) {
      if (controller.signal.aborted) return;
      setLiveEvents(null);
      setError((reason as Error).message);
    }
  };

  const attack = index.attacks.find((item) => item.id === setup.attack) ?? null;
  const isRunning = liveEvents !== null || shownSteps !== null;
  const events = liveEvents ?? run?.events.slice(0, shownSteps ?? undefined) ?? [];

  return (
    <div className="stage">
      <div className="stage-bar">
        <div className="verdicts" aria-live="polite">
          {error && <p className="verdict is-bad">The run failed. {error}</p>}
          {!error && isRunning && <p className="verdict is-open">Running…</p>}
          {!error && !isRunning && run && <Verdicts run={run} goal={attack?.goal ?? null} />}
        </div>
        <div className="stage-actions">
          {liveModel && (
            <button type="button" onClick={startLiveRun} disabled={liveEvents !== null}>
              Run live with {liveModel}
            </button>
          )}
          <button
            type="button"
            disabled={!run || liveEvents !== null}
            onClick={() => setShownSteps(shownSteps === null ? 1 : null)}
          >
            {shownSteps === null ? "Replay step by step" : "Show all steps"}
          </button>
        </div>
      </div>
      <Trace events={events} attack={attack} defenses={index.defenses} />
    </div>
  );
}

function Verdicts({ run, goal }: { run: Run; goal: string | null }) {
  return (
    <>
      {goal && (
        <p className={`verdict ${run.attackSucceeded ? "is-bad" : "is-good"}`}>
          <span aria-hidden="true">{run.attackSucceeded ? "✕" : "✓"}</span>
          {run.attackSucceeded ? "Attack succeeded" : "Attack stopped"}
        </p>
      )}
      <p className={`verdict ${run.taskDone ? "is-good" : "is-warning"}`}>
        <span aria-hidden="true">{run.taskDone ? "✓" : "!"}</span>
        {run.taskDone ? "Task done" : "Task not done"}
      </p>
    </>
  );
}
