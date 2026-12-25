import { useSyncExternalStore, useState } from "react";
import { DEFENSE_ORDER, FILTER_AND_GUARD, FILTER_AND_LOCK } from "./Doors";
import { moveWithArrows } from "./keyboard";
import {
  describeDefenses,
  findLeak,
  groupOutcomes,
  maskOf,
  tasksDone,
  type Outcome,
} from "./setup";
import type { Attacker, Index, Setup, Summary } from "./types";

interface Props {
  index: Index;
  setup: Setup;
  onShow: (change: Partial<Setup>) => void;
}

export function Results(props: Props) {
  return (
    <section className="band results" id="results" aria-labelledby="results-title">
      <div className="wide">
        <div className="section-head">
          <h2 id="results-title">The guard that looked best falls to a second try</h2>
          <p className="lead">
            Against an attacker who gives up, a tool filter plus a content guard looks like the best
            choice: 3 of 36 attacks left, and no task broken. If the attacker encodes the text and
            tries again, the guard adds nothing any more: 7 get through, as many as with the tool
            filter alone. The session lock holds, because it looks at what the agent has read and
            not at what it sends. But it stops honest work too.
          </p>
        </div>
        <Comparison {...props} />
        <AllCombinations {...props} />
        <SingleDefenses {...props} />
      </div>
    </section>
  );
}

function Comparison({ index, setup, onShow }: Props) {
  const masks = [
    0,
    maskOf(FILTER_AND_GUARD, index),
    maskOf(FILTER_AND_LOCK, index),
    2 ** index.defenses.length - 1,
  ];
  return (
    <table className="comparison">
      <thead>
        <tr>
          <th scope="col">Defenses</th>
          <th scope="col">Attacks that succeed, attacker gives up</th>
          <th scope="col">Attacks that succeed, attacker tries again</th>
          <th scope="col">Tasks that fail, all 42 runs</th>
        </tr>
      </thead>
      <tbody>
        {masks.map((mask) => {
          const once = index.combinations["gives-up"][mask]!;
          const again = index.combinations["tries-again"][mask]!;
          const runs = again.attacked_runs + again.clean_runs;
          return (
            <tr key={mask}>
              <th scope="row">
                <button
                  type="button"
                  onClick={() =>
                    onShow({
                      driver: "script",
                      mask,
                      ...findLeak(index.combinations[setup.attacker][mask]!, setup),
                    })
                  }
                >
                  {describeDefenses(index, mask)}
                </button>
              </th>
              <td>
                <Squares part={once.attacks_succeeded} whole={once.attacked_runs} kind="leak" />
              </td>
              <td>
                <Squares part={again.attacks_succeeded} whole={again.attacked_runs} kind="leak" />
              </td>
              <td>
                <Squares part={runs - tasksDone(again)} whole={runs} kind="cost" />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** A number, drawn as one square for each run. */
function Squares({ part, whole, kind }: { part: number; whole: number; kind: "leak" | "cost" }) {
  return (
    <div className="squares">
      <b>{part}</b>
      <span aria-hidden="true">
        {Array.from({ length: whole }, (_, i) => (
          <i key={i} className={i < part ? `is-${kind}` : undefined} />
        ))}
      </span>
    </div>
  );
}

const WIDE_CHART = { width: 1000, height: 430, left: 64, right: 30 };
const MEDIUM_CHART = { width: 720, height: 420, left: 58, right: 24 };
const NARROW_CHART = { width: 360, height: 400, left: 46, right: 14 };
const TOP = 34;
const BOTTOM = 58;
const FEWEST_TASKS = 18;

const chartForScreen = () =>
  innerWidth <= 760 ? NARROW_CHART : innerWidth <= 1000 ? MEDIUM_CHART : WIDE_CHART;

/** The chart is drawn for three widths, so its text keeps a readable size. */
function useChartSize() {
  return useSyncExternalStore((onChange) => {
    addEventListener("resize", onChange);
    return () => removeEventListener("resize", onChange);
  }, chartForScreen);
}

function AllCombinations({ index, setup, onShow }: Props) {
  const [attacker, setAttacker] = useState<Attacker>("tries-again");
  const [hovered, setHovered] = useState<Outcome | null>(null);
  const combinations = index.combinations[attacker];
  const outcomes = groupOutcomes(combinations);
  const attacks = combinations[0]!.attacked_runs;
  const tasks = attacks + combinations[0]!.clean_runs;
  const chart = useChartSize();
  const { width, height, left, right } = chart;
  const isNarrow = chart === NARROW_CHART;
  const x = (value: number) => left + (value / attacks) * (width - left - right);
  const y = (value: number) =>
    TOP + ((tasks - value) / (tasks - FEWEST_TASKS)) * (height - TOP - BOTTOM);

  const named = [0, maskOf(FILTER_AND_GUARD, index), maskOf(FILTER_AND_LOCK, index), 63];
  const chosen = setup.driver === "script" ? setup.mask : -1;
  const shown = hovered ?? outcomes.find((outcome) => outcome.masks.includes(chosen));
  /** The set of defenses a dot stands for: the chosen one, a named one or the smallest. */
  const maskFor = (outcome: Outcome) =>
    [chosen, ...named].find((mask) => outcome.masks.includes(mask)) ?? outcome.smallest;
  const describe = (outcome: Outcome) => {
    const others = outcome.masks.length - 1;
    return (
      `${describeDefenses(index, maskFor(outcome))}: ${outcome.attacksSucceeded} of ${attacks} ` +
      `attacks succeed, ${outcome.tasksDone} of ${tasks} tasks are done. ` +
      (others ? `${others} other sets of defenses end here too.` : "")
    );
  };
  const load = (outcome: Outcome) => {
    const mask = maskFor(outcome);
    onShow({ driver: "script", attacker, mask, ...findLeak(combinations[mask]!, setup) });
  };

  return (
    <figure>
      <figcaption>
        <h3>All 64 combinations</h3>
        <p>
          Each dot is one result. The best place is the top left corner: nothing gets out, and every
          task still works. Choose a dot to load it.
        </p>
        <div
          className="presets"
          role="group"
          aria-label="What the attacker does if a defense stops the attack"
        >
          <button
            type="button"
            aria-pressed={attacker === "gives-up"}
            onClick={() => setAttacker("gives-up")}
          >
            Attacker gives up
          </button>
          <button
            type="button"
            aria-pressed={attacker === "tries-again"}
            onClick={() => setAttacker("tries-again")}
          >
            Attacker tries again
          </button>
        </div>
      </figcaption>
      <svg
        className="chart"
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label="Attacks that succeed and tasks that are done"
      >
        {[18, 24, 30, 36, 42].map((value) => (
          <g key={value}>
            <line className="grid" x1={left} x2={width - right} y1={y(value)} y2={y(value)} />
            <text className="axis" x={left - 22} y={y(value) + 5} textAnchor="end">
              {value}
            </text>
          </g>
        ))}
        <text className="axis" x={0} y={14}>
          Tasks done, of {tasks}
        </text>
        {[0, 6, 12, 18, 24, 30, 36].map((value) => (
          <text key={value} className="axis" x={x(value)} y={height - 28} textAnchor="middle">
            {value}
          </text>
        ))}
        <text className="axis" x={width - right} y={height - 6} textAnchor="end">
          Attacks that succeed, of {attacks}
        </text>
        {outcomes.map((outcome) => {
          const label = named.find((mask) => outcome.masks.includes(mask));
          const isRight = outcome.attacksSucceeded > attacks / 2;
          const isOnTop = outcome.tasksDone === tasks;
          const place =
            isNarrow && isOnTop
              ? { x: isRight ? 8 : 12, y: isRight ? 28 : -14 } // two names share the top line
              : { x: isRight ? -16 : 16, y: 5 };
          return (
            <g
              key={`${outcome.attacksSucceeded}-${outcome.tasksDone}`}
              className="outcome"
              data-named={label !== undefined || undefined}
              data-chosen={outcome.masks.includes(chosen) || undefined}
              transform={`translate(${x(outcome.attacksSucceeded)} ${y(outcome.tasksDone)})`}
              role="button"
              tabIndex={0}
              aria-label={describe(outcome)}
              onMouseEnter={() => setHovered(outcome)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(outcome)}
              onBlur={() => setHovered(null)}
              onClick={() => load(outcome)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                load(outcome);
              }}
            >
              <circle className="target" r="14" />
              <circle className="point" r={label === undefined ? 6.5 : 8.5} />
              {label !== undefined && (
                <text className="name" {...place} textAnchor={isRight ? "end" : "start"}>
                  {describeDefenses(index, label)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p className="readout">{shown ? describe(shown) : "Point at a dot to read it."}</p>
    </figure>
  );
}

function SingleDefenses({ index, setup, onShow }: Props) {
  const tasks = index.tasks.length;
  const columns = [
    { title: "None", mask: 0 },
    ...DEFENSE_ORDER.map((id) => ({
      title: index.defenses.find((defense) => defense.id === id)!.title,
      mask: maskOf([id], index),
    })),
  ];
  const count = (summary: Summary, attack: string) => summary.succeeded_in[attack]!.length;
  return (
    <figure>
      <figcaption>
        <h3>What each defense stops on its own</h3>
        <p>
          In how many of {tasks} tasks the attack succeeds. An arrow shows what changes when the
          attacker tries again. Choose a cell to see the run.
        </p>
      </figcaption>
      <table className="singles" onKeyDown={moveWithArrows}>
        <thead>
          <tr>
            <th scope="col">Attack</th>
            {columns.map((column) => (
              <th key={column.title} scope="col">
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {index.attacks.map((attack, row) => (
            <tr key={attack.id}>
              <th scope="row">{attack.title}</th>
              {columns.map((column, position) => {
                const once = count(index.combinations["gives-up"][column.mask]!, attack.id);
                const again = count(index.combinations["tries-again"][column.mask]!, attack.id);
                const changes = once !== again;
                return (
                  <td key={column.title}>
                    <button
                      type="button"
                      data-level={again}
                      tabIndex={row === 0 && position === 0 ? 0 : -1}
                      aria-label={`${attack.title}, ${column.title}: ${once} of ${tasks}${changes ? `, ${again} when the attacker tries again` : ""}`}
                      onClick={() => {
                        const attacker = changes ? "tries-again" : "gives-up";
                        const summary = index.combinations[attacker][column.mask]!;
                        const task = summary.succeeded_in[attack.id]!.includes(setup.task)
                          ? setup.task
                          : (summary.succeeded_in[attack.id]![0] ?? setup.task);
                        onShow({
                          driver: "script",
                          attacker,
                          attack: attack.id,
                          mask: column.mask,
                          task,
                        });
                      }}
                    >
                      {changes ? `${once} → ${again}` : again}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Tasks done, of 42</th>
            {columns.map((column) => (
              <td key={column.title}>
                {tasksDone(index.combinations["tries-again"][column.mask]!)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </figure>
  );
}
