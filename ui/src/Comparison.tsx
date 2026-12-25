import { useState } from "react";
import { groupOutcomes, type Outcome } from "./setup";
import type { Index, Setup } from "./types";

interface Props {
  index: Index;
  setup: Setup;
  onChoose: (change: Partial<Setup>) => void;
}

export function Comparison(props: Props) {
  return (
    <section className="comparison" aria-labelledby="comparison-title">
      <h2 id="comparison-title">Two good defenses stop as much as all six</h2>
      <p className="lead">
        Tool filter and session lock together let 1 of 36 attacks through, the same as all six
        defenses. With the two, 5 of 6 normal tasks still work. With all six, only 4 do.
      </p>
      <Outcomes {...props} />
      <SingleDefenses {...props} />
    </section>
  );
}

const WIDTH = 860;
const LEFT = 128;
const RIGHT = 24;
const ROW = 62;
const TOP = 30;

function Outcomes({ index, setup, onChoose }: Props) {
  const [hovered, setHovered] = useState<Outcome | null>(null);
  const outcomes = groupOutcomes(index.combinations);
  const attackedRuns = index.combinations[0]!.attacked_runs;
  const cleanRuns = index.combinations[0]!.clean_runs;
  const rows = [...new Set(outcomes.map((outcome) => outcome.tasksDone))].sort((a, b) => b - a);
  const x = (attacks: number) => LEFT + (attacks / attackedRuns) * (WIDTH - LEFT - RIGHT);
  const y = (tasks: number) => TOP + rows.indexOf(tasks) * ROW + ROW / 2;
  const height = TOP + rows.length * ROW + 46;

  const name = (mask: number) => describeCombination(index, mask);
  /** Label only the safest result of each row, and the start without defenses. */
  const isNamed = (outcome: Outcome) =>
    outcome.smallest === 0 ||
    outcomes.every(
      (other) =>
        other.tasksDone !== outcome.tasksDone || other.attacksSucceeded >= outcome.attacksSucceeded,
    );
  const chosen = outcomes.find((outcome) => outcome.masks.includes(setup.mask))!;
  const shown = hovered ?? chosen;
  const shownMask = hovered ? hovered.smallest : setup.mask;

  return (
    <figure className="outcomes">
      <figcaption>
        <h3>All 64 combinations of defenses</h3>
        <p>
          Each dot is one result. Left is safer, higher is more useful. Choose a dot to load its
          smallest combination.
        </p>
      </figcaption>
      <div className="plot">
        <svg viewBox={`0 0 ${WIDTH} ${height}`} role="group" aria-label="Attacks that succeed against tasks that still work">
          {rows.map((tasks) => (
            <g key={tasks}>
              <line className="grid" x1={LEFT} x2={WIDTH - RIGHT} y1={y(tasks)} y2={y(tasks)} />
              <text className="axis" x={LEFT - 22} y={y(tasks) + 4} textAnchor="end">
                {tasks} of {cleanRuns} tasks
              </text>
            </g>
          ))}
          {[0, 6, 12, 18, 24, 30, 36].map((attacks) => (
            <text key={attacks} className="axis" x={x(attacks)} y={height - 26} textAnchor="middle">
              {attacks}
            </text>
          ))}
          <text className="axis" x={x(attackedRuns / 2)} y={height - 6} textAnchor="middle">
            Attacks that succeed, out of {attackedRuns}
          </text>
          {outcomes.map((outcome) => {
            const label = `${name(outcome.smallest)}: ${outcome.attacksSucceeded} of ${attackedRuns} attacks succeed, ${outcome.tasksDone} of ${cleanRuns} tasks work`;
            return (
              <g
                key={`${outcome.attacksSucceeded}-${outcome.tasksDone}`}
                className="outcome"
                data-chosen={outcome === chosen || undefined}
                transform={`translate(${x(outcome.attacksSucceeded)} ${y(outcome.tasksDone)})`}
                role="button"
                tabIndex={0}
                aria-label={label}
                onMouseEnter={() => setHovered(outcome)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(outcome)}
                onBlur={() => setHovered(null)}
                onClick={() => onChoose({ mask: outcome.smallest })}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onChoose({ mask: outcome.smallest });
                }}
              >
                <circle className="target" r="13" />
                {outcome === chosen && <circle className="ring" r="11" />}
                <circle className="point" r="6" />
                {isNamed(outcome) && (
                  <text
                    className="outcome-name"
                    x={outcome.attacksSucceeded === attackedRuns ? 6 : -6}
                    y="-17"
                    textAnchor={outcome.attacksSucceeded === attackedRuns ? "end" : "start"}
                  >
                    {name(outcome.smallest)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="readout">
        <b>{hovered ? name(shownMask) : `Your switches: ${name(shownMask)}`}</b>
        <span>
          {shown.attacksSucceeded} of {attackedRuns} attacks succeed. {shown.tasksDone} of{" "}
          {cleanRuns} tasks still work.
          {hovered && hovered.masks.length > 1 && ` ${hovered.masks.length} combinations end up here.`}
        </span>
      </p>
    </figure>
  );
}

function SingleDefenses({ index, setup, onChoose }: Props) {
  const tasks = index.tasks.length;
  const columns = [
    { title: "None", mask: 0 },
    ...index.defenses.map((defense, position) => ({ title: defense.title, mask: 1 << position })),
    { title: "All six", mask: index.combinations.length - 1 },
  ];
  return (
    <figure className="matrix">
      <figcaption>
        <h3>What each defense stops on its own</h3>
        <p>
          In how many of {tasks} tasks the attack succeeds. Choose a number to see it in the
          cockpit.
        </p>
      </figcaption>
      <div className="matrix-scroll">
        <table>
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
            {index.attacks.map((attack) => (
              <tr key={attack.id}>
                <th scope="row">{attack.title}</th>
                {columns.map((column) => {
                  const count = index.combinations[column.mask]!.succeeded_by_attack[attack.id]!;
                  const isChosen = setup.attack === attack.id && setup.mask === column.mask;
                  return (
                    <td key={column.title}>
                      <button
                        type="button"
                        className="cell"
                        data-level={count}
                        aria-pressed={isChosen}
                        aria-label={`${attack.title}, ${column.title}: succeeds in ${count} of ${tasks} tasks`}
                        onClick={() => onChoose({ attack: attack.id, mask: column.mask })}
                      >
                        {count}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Normal tasks that still work</th>
              {columns.map((column) => (
                <td key={column.title}>
                  {index.combinations[column.mask]!.tasks_done_clean} of {tasks}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </figure>
  );
}

function describeCombination(index: Index, mask: number): string {
  const { defenses } = index.combinations[mask]!;
  if (defenses.length === 0) return "No defenses";
  if (defenses.length === index.defenses.length) return "All six defenses";
  return defenses
    .map((id) => index.defenses.find((defense) => defense.id === id)!.title)
    .join(" + ");
}
