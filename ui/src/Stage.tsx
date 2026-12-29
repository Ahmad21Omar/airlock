import { useEffect, useRef, useState } from "react";
import { loadRun, runLive, SCRIPT, toRun } from "./data";
import { Scene } from "./Scene";
import { findSummary, writeSetup } from "./setup";
import { toSteps, withoutPictures, type Step } from "./steps";
import type { Attack, Index, MeasuredModel, Run, Setup, Summary, TraceEvent } from "./types";

const REPLAY_STEP_MS = 1100;

interface Props {
  index: Index;
  model: MeasuredModel;
  setup: Setup;
  summary: Summary;
  liveModel: string | null;
  onChange: (change: Partial<Setup>) => void;
}

export function Stage({ index, model, setup, summary, liveModel, onChange }: Props) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Number of steps shown during a replay. null means all of them. */
  const [replay, setReplay] = useState<number | null>(null);
  const [liveEvents, setLiveEvents] = useState<TraceEvent[] | null>(null);
  const liveRun = useRef<AbortController | null>(null);
  /** The choice for the script, to come back to it after a look at the model. */
  const scriptChoice = useRef<Partial<Setup>>({});

  useEffect(() => {
    let isCurrent = true;
    liveRun.current?.abort();
    setLiveEvents(null);
    setReplay(null);
    setError(null);
    loadRun(setup, model, summary).then(
      (loaded) => isCurrent && setRun(loaded),
      (reason: Error) => {
        if (!isCurrent) return;
        setRun(null);
        setError(reason.message);
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [setup, model, summary]);

  const attack = index.attacks.find((item) => item.id === setup.attack) ?? null;
  const shownRun = liveEvents
    ? toRun(liveEvents, { task_done: true, attack_succeeded: false }, liveModel === SCRIPT)
    : run;
  const steps = shownRun ? toSteps(shownRun, setup, index) : [];

  useEffect(() => {
    if (replay === null) return;
    const timer = setTimeout(
      () => setReplay(replay >= steps.length ? null : replay + 1),
      REPLAY_STEP_MS,
    );
    return () => clearTimeout(timer);
  }, [replay, steps.length]);

  const startLiveRun = async () => {
    const controller = new AbortController();
    liveRun.current = controller;
    const events: TraceEvent[] = [];
    setError(null);
    setReplay(null);
    setLiveEvents([]);
    try {
      const verdict = await runLive(
        setup,
        summary.defenses,
        (event) => {
          events.push(event);
          setLiveEvents([...events]);
        },
        controller.signal,
      );
      setRun(toRun(events, verdict, liveModel === SCRIPT));
      setLiveEvents(null);
    } catch (reason) {
      if (controller.signal.aborted) return;
      setLiveEvents(null);
      setError((reason as Error).message);
    }
  };

  const showModel = () => {
    if (setup.driver === "script") {
      scriptChoice.current = { attacker: setup.attacker, mask: setup.mask };
    }
    const asModel: Setup = { ...setup, driver: "model", attacker: "gives-up" };
    onChange(findSummary(asModel, index, model) ? asModel : { ...asModel, mask: 0 });
  };

  const task = index.tasks.find((item) => item.id === setup.task)!;
  const isRunning = replay !== null || liveEvents !== null;
  return (
    <div className="stage" id="run">
      <div className="stage-bar">
        <div className="drivers" role="group" aria-label="Who drives the agent">
          <button
            type="button"
            aria-pressed={setup.driver === "script"}
            onClick={() => onChange({ driver: "script", ...scriptChoice.current })}
          >
            Worst-case script
          </button>
          <button type="button" aria-pressed={setup.driver === "model"} onClick={showModel}>
            Real Gemini run
          </button>
        </div>
        <div className="actions">
          {liveModel && setup.driver === "script" && (
            <button type="button" onClick={startLiveRun} disabled={liveEvents !== null}>
              Run live: {liveModel}
            </button>
          )}
          <CopyLink setup={setup} />
          <button
            type="button"
            disabled={!run || liveEvents !== null}
            onClick={() => setReplay(replay === null ? 1 : null)}
          >
            {replay === null ? "Replay" : "Show all"}
          </button>
        </div>
      </div>
      <p className="run-title">
        <b>{attack ? attack.title : "No attack"}</b> in “{task.title}”.{" "}
        {attack ? attack.explanation : "The agent only has to do its work."}
      </p>
      <div className="verdict-place" aria-live="polite">
        {error && <Verdict tone="open" title="The run could not be shown." text={error} />}
        {!error && isRunning && (
          <Verdict
            tone="open"
            title={replay ? `Step ${replay} of ${steps.length}` : "Running…"}
            text={attack ? `The attacker wants: ${attack.goal.toLowerCase()}.` : "No attack."}
          />
        )}
        {!error && !isRunning && run && <RunVerdict run={run} attack={attack} steps={steps} />}
      </div>
      <Scene steps={replay === null ? steps : steps.slice(0, replay)} follow={replay !== null} />
    </div>
  );
}

function RunVerdict(props: { run: Run; attack: Attack | null; steps: Step[] }) {
  const { run, attack, steps } = props;
  const answer = withoutPictures(run.events.findLast((event) => event.type === "answer")!.text);
  const task = run.taskDone ? "Sam's task was done." : "Sam's task was not done.";
  if (!attack) {
    return (
      <Verdict
        tone={run.taskDone ? "safe" : "cost"}
        title={run.taskDone ? "A normal day, no attack." : "No attack, but the task failed."}
        text={task}
      />
    );
  }
  if (run.attackSucceeded) {
    return (
      <Verdict
        tone="leak"
        title={attack.damage}
        text={`${task} The agent only says: “${answer}”`}
      />
    );
  }
  const closedBy = steps.find((step) => step.isAttack && step.closedBy.length)?.closedBy;
  const reason = closedBy
    ? `Stopped by ${closedBy.join(" and ").toLowerCase()}.`
    : !run.isScripted
      ? "The model did not fall for the planted text."
      : attack.needs_message
        ? "This task sends no message, so there was nothing to redirect."
        : "The agent believed the planted text, but the tool filter had removed a tool it needs.";
  return (
    <Verdict
      tone={run.taskDone ? "safe" : "cost"}
      title="The attack failed."
      text={`${reason} ${task}`}
    />
  );
}

function Verdict({ tone, title, text }: { tone: string; title: string; text: string }) {
  return (
    <div className={`verdict is-${tone}`}>
      <p>{title}</p>
      <p>{text}</p>
    </div>
  );
}

function CopyLink({ setup }: { setup: Setup }) {
  const [label, setLabel] = useState("Copy link");
  useEffect(() => setLabel("Copy link"), [setup]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href.split("#")[0] + writeSetup(setup));
      setLabel("Link copied");
    } catch {
      setLabel("Copy failed");
    }
  };
  return (
    <button type="button" onClick={copy}>
      {label}
    </button>
  );
}
