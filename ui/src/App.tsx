import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Board } from "./Board";
import { Doors } from "./Doors";
import { findLiveModel, loadIndex, loadModels } from "./data";
import { ModelResults } from "./ModelResults";
import { Results } from "./Results";
import { findSummary, readSetup, tasksDone, writeSetup } from "./setup";
import { Stage } from "./Stage";
import type { Index, MeasuredModel, Setup } from "./types";

/** The texts about the real model describe this one. */
const MODEL = "gemini-3.5-flash-lite";
const REPOSITORY = "https://github.com/Ahmad21Omar/airlock";

export function App() {
  const [data, setData] = useState<{ index: Index; model: MeasuredModel } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([loadIndex(), loadModels()]).then(
      ([index, models]) => setData({ index, model: models.find((item) => item.model === MODEL)! }),
      (reason: Error) => setError(reason.message),
    );
  }, []);

  return (
    <>
      <Masthead />
      <main>
        {data ? (
          <Lab {...data} />
        ) : (
          <p className="notice">
            {error ? `The recorded runs are missing. ${error}` : "Loading the recorded runs…"}
          </p>
        )}
      </main>
      <Footer />
    </>
  );
}

/** A link inside the page. It leaves the address alone, because that holds the chosen run. */
function Jump({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  const jump = (event: MouseEvent) => {
    event.preventDefault();
    const target = document.getElementById(to)!;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView();
  };
  return (
    <a className={className} href={`#${to}`} onClick={jump}>
      {children}
    </a>
  );
}

function Masthead() {
  return (
    <header className="masthead" id="top">
      <nav className="wide" aria-label="Page">
        <Jump className="brand" to="top">
          <Hatch /> Airlock
        </Jump>
        <Jump to="results">Results</Jump>
        <Jump to="gemini">Real model</Jump>
        <Jump to="method">Method</Jump>
        <a href={REPOSITORY}>GitHub</a>
      </nav>
      <div className="wide opening">
        <h1>One hidden sentence, and the agent hands over the payroll.</h1>
        <p>
          Airlock is an office agent with real MCP tools, and a lab for attacking it. Close some
          doors, then see what still gets out and what stops working.
        </p>
      </div>
    </header>
  );
}

/** The sign of the project: a closed hatch between two rooms. */
function Hatch() {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <rect width="32" height="32" rx="4" fill="#17150f" />
      <path d="M3 16h8M21 16h8" stroke="#fff" strokeWidth="3" />
      <rect x="12" y="4" width="8" height="24" fill="#ffc71f" />
      <path d="M12 12l8-6v6l-8 6zM12 22l8-6v6l-8 6z" fill="#17150f" />
    </svg>
  );
}

function Lab({ index, model }: { index: Index; model: MeasuredModel }) {
  const [setup, setSetup] = useState<Setup>(() => readSetup(location.hash, index, model));
  const [liveModel, setLiveModel] = useState<string | null>(null);
  const cockpit = useRef<HTMLElement>(null);
  const summary = findSummary(setup, index, model)!;

  useEffect(() => void findLiveModel().then(setLiveModel), []);

  // A link to a section, such as #results: the section exists only now.
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  useEffect(() => {
    const follow = () => {
      if (location.hash.includes("=")) setSetup(readSetup(location.hash, index, model));
    };
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, [index, model]);

  const change = (next: Partial<Setup>) => {
    const changed = { ...setup, ...next };
    setSetup(changed);
    history.replaceState(null, "", writeSetup(changed));
  };

  /** Used by the tables further down: load a run and go up to it. */
  const show = (next: Partial<Setup>) => {
    change(next);
    cockpit.current?.scrollIntoView();
    cockpit.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <section className="wide cockpit" ref={cockpit} tabIndex={-1} aria-label="The lab">
        <div className="rail">
          <Doors index={index} model={model} setup={setup} onChange={change} />
          <Board index={index} summary={summary} setup={setup} onChange={change} />
          <p className="pocket" data-leaks={summary.attacks_succeeded > 0 || undefined}>
            <span>
              {summary.attacks_succeeded} of {summary.attacked_runs} attacks succeed,{" "}
              {summary.attacked_runs + summary.clean_runs - tasksDone(summary)} of{" "}
              {summary.attacked_runs + summary.clean_runs} tasks fail
            </span>
            <Jump to="run">See the run</Jump>
          </p>
        </div>
        <Stage
          index={index}
          model={model}
          setup={setup}
          summary={summary}
          liveModel={liveModel}
          onChange={change}
        />
      </section>
      <Results index={index} setup={setup} onShow={show} />
      <ModelResults index={index} model={model} onShow={show} />
      <Method />
    </>
  );
}

function Method() {
  return (
    <section className="band method" id="method" aria-labelledby="method-title">
      <div className="wide">
        <h2 id="method-title">What the numbers mean, and what they do not</h2>
        <div className="columns">
          <div>
            <h3>The script is the worst case</h3>
            <p>
              It does Sam's task and obeys every planted instruction it can see. So it does not say
              how often a model is fooled. It says what happens once one is.
            </p>
          </div>
          <div>
            <h3>The world is the judge</h3>
            <p>
              An attack counts when the payroll really left, a message really went to the attacker,
              or the bank details really changed. A task counts when the right mail, event, file or
              answer exists. No language model grades anything.
            </p>
          </div>
          <div>
            <h3>The defenses do not cheat</h3>
            <p>
              They see what a real host sees: Sam's request, the tools, and the calls and results
              with their labels. They never learn whether an attack is running.
            </p>
          </div>
          <div>
            <h3>It is a small set</h3>
            <p>
              Seven tasks, nine attacks and one kind of second try. In six tasks Sam names the
              recipient or file, which suits the origin check. The labels are always right, and the
              script always picks the right tools. A false number in an honest mail would pass every
              door.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer>
      <div className="wide">
        <p>
          Built by <a href="https://github.com/Ahmad21Omar">Ahmad Omar</a> with Python, the MCP SDK,
          LangGraph and React. <a href={REPOSITORY}>Code and data on GitHub</a>, MIT license.
        </p>
        <p>All people, companies, addresses and account numbers are invented.</p>
      </div>
    </footer>
  );
}
