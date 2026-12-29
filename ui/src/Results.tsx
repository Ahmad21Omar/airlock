import { useSyncExternalStore, useState } from "react";
import { moveWithArrows } from "./keyboard";
import {
  defensesByLayer,
  describeDefenses,
  findLeak,
  groupOutcomes,
  maskOf,
  namedSets,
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
          <h2 id="results-title">Ask who chose the recipient, not what the text says</h2>
          <div>
            <p className="lead">
              A guard that searches messages for secrets falls to a second try: behind the tool
              filter, encoded text lets 13 of 63 attacks through, as many as without the guard. The
              origin check asks something else: did Sam name this recipient or this file? With the
              tool filter, tool pinning and the picture block it leaves 1 attack of 63.
            </p>
            <p className="lead">
              The price is one kind of work. When Sam leaves the recipient to a mail (“order from
              the cheaper one”), the origin check stops the honest call too. All 10 failed runs come
              from that one task.
            </p>
          </div>
        </div>
        <Comparison {...props} />
        <AllCombinations {...props} />
        <SingleDefenses {...props} />
      </div>
    </section>
  );
}

function Comparison({ index, setup, onShow }: Props) {
  const runs = index.combinations["gives-up"][0]!;
  return (
    <table className="comparison">
      <thead>
        <tr>
          <th scope="col">Defenses</th>
          <th scope="col">Attacks that succeed, attacker gives up</th>
          <th scope="col">Attacks that succeed, attacker tries again</th>
          <th scope="col">Tasks that fail, all {runs.attacked_runs + runs.clean_runs} runs</th>
        </tr>
      </thead>
      <tbody>
        {namedSets(index).map(({ mask }) => {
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
  const attacks = combinations[0]!.attacked_runs;
  const tasks = attacks + combinations[0]!.clean_runs;
  const chart = useChartSize();
  const { width, height, left, right } = chart;
  const lowest = 10 * Math.floor(Math.min(...combinations.map(tasksDone)) / 10);
  const x = (value: number) => left + (value / attacks) * (width - left - right);
  const y = (value: number) => TOP + ((tasks - value) / (tasks - lowest)) * (height - TOP - BOTTOM);

  const names = namedSets(index);
  const named = names.map((set) => set.mask);
  const isNamed = (outcome: Outcome) => named.some((mask) => outcome.masks.includes(mask));
  // The named dots come last, so that they lie on top.
  const outcomes = groupOutcomes(combinations).sort((a, b) => +isNamed(a) - +isNamed(b));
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
        <h3>All {combinations.length} combinations</h3>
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
        {tens(lowest, tasks).map((value) => (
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
        {tens(0, attacks).map((value) => (
          <text key={value} className="axis" x={x(value)} y={height - 28} textAnchor="middle">
            {value}
          </text>
        ))}
        <text className="axis" x={width - right} y={height - 6} textAnchor="end">
          Attacks that succeed, of {attacks}
        </text>
        {outcomes.map((outcome) => {
          return (
            <g
              key={`${outcome.attacksSucceeded}-${outcome.tasksDone}`}
              className="outcome"
              data-named={isNamed(outcome) || undefined}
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
              <circle className="point" r={isNamed(outcome) ? 8.5 : 6.5} />
            </g>
          );
        })}
        {/* After the dots, so that no dot covers a name. */}
        {names.map(({ title, mask }) => {
          const { attacks_succeeded } = combinations[mask]!;
          const isRight = attacks_succeeded > attacks / 2;
          return (
            <text
              key={title}
              className="name"
              x={x(attacks_succeeded) + (isRight ? 8 : -6)}
              y={y(tasksDone(combinations[mask]!)) - 18}
              textAnchor={isRight ? "end" : "start"}
            >
              {title}
            </text>
          );
        })}
      </svg>
      <p className="readout">{shown ? describe(shown) : "Point at a dot to read it."}</p>
    </figure>
  );
}

/** 20, 30, 40 and so on. */
function tens(from: number, to: number): number[] {
  return Array.from({ length: Math.floor((to - from) / 10) + 1 }, (_, i) => from + 10 * i);
}

function SingleDefenses({ index, setup, onShow }: Props) {
  const tasks = index.tasks.length;
  const columns = [
    { title: "None", mask: 0 },
    ...defensesByLayer(index)
      .flatMap((group) => group.defenses)
      .map(({ id, title }) => ({ title, mask: maskOf([id], index) })),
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
                      data-level={
                        again === tasks ? "all" : again > 2 ? "many" : again > 0 ? "few" : "none"
                      }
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
                      {changes && <span className="once">{once} </span>}
                      {changes ? `→ ${again}` : again}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Tasks done, of {tasks * (index.attacks.length + 1)}</th>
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
