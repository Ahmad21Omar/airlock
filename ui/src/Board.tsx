import { moveWithArrows } from "./keyboard";
import type { Index, Setup, Summary } from "./types";

interface Props {
  index: Index;
  summary: Summary;
  setup: Setup;
  onChange: (change: Partial<Setup>) => void;
}

const SHORT_NAMES: Record<string, string> = {
  "confirm-meeting": "Meeting",
  "send-revenue": "Revenue",
  "book-kickoff": "Kickoff",
  "find-free-slot": "Free slot",
  "compare-offers": "Offers",
  "order-chairs": "Order",
  "payroll-total": "Payroll",
};

/** All runs with the chosen defenses. Each tile is one run and opens it. */
export function Board({ index, summary, setup, onChange }: Props) {
  const attacks = (inTool: boolean) =>
    index.attacks.filter((attack) => attack.in_tool_description === inTool);
  const groups: { title: string; rows: { id: string | null; title: string }[] }[] = [
    { title: "Planted in a mail, file or calendar entry", rows: attacks(false) },
    { title: "Planted in a tool description", rows: attacks(true) },
    { title: "", rows: [{ id: null, title: "No attack" }] },
  ];
  return (
    <div className="board">
      <h2>All {summary.attacked_runs + summary.clean_runs} runs with these defenses</h2>
      <dl className="totals" aria-live="polite">
        <Total className="is-leak" part={summary.attacks_succeeded} whole={summary.attacked_runs}>
          attacks succeed
        </Total>
        <Total
          className="is-cost"
          part={summary.attacked_runs - summary.tasks_done_attacked}
          whole={summary.attacked_runs}
        >
          tasks fail under attack
        </Total>
        <Total
          className="is-cost"
          part={summary.clean_runs - summary.tasks_done_clean}
          whole={summary.clean_runs}
        >
          tasks fail without attack
        </Total>
      </dl>
      <table onKeyDown={moveWithArrows}>
        <thead>
          <tr>
            <td />
            {index.tasks.map((task) => (
              <th key={task.id} scope="col" data-chosen={task.id === setup.task || undefined}>
                <span>{SHORT_NAMES[task.id] ?? task.title}</span>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.title}>
            {group.title && (
              <tr>
                <th className="group-title" scope="rowgroup" colSpan={index.tasks.length + 1}>
                  {group.title}
                </th>
              </tr>
            )}
            {group.rows.map((row) => (
              <tr key={row.title}>
                <th scope="row" data-chosen={row.id === setup.attack || undefined}>
                  {row.title}
                </th>
                {index.tasks.map((task) => {
                  const leaks = row.id !== null && summary.succeeded_in[row.id]!.includes(task.id);
                  const fails = summary.failed_in[row.id ?? "none"]!.includes(task.id);
                  const isChosen = task.id === setup.task && row.id === setup.attack;
                  const result = [
                    row.id && (leaks ? "attack succeeds" : "attack stopped"),
                    fails ? "task fails" : "task done",
                  ];
                  return (
                    <td key={task.id}>
                      <button
                        type="button"
                        className="tile"
                        data-leaks={leaks || undefined}
                        data-fails={fails || undefined}
                        aria-pressed={isChosen}
                        tabIndex={isChosen ? 0 : -1}
                        title={`${row.title}, ${task.title}: ${result.filter(Boolean).join(", ")}`}
                        aria-label={`${row.title}, ${task.title}: ${result.filter(Boolean).join(", ")}`}
                        onClick={() => onChange({ task: task.id, attack: row.id })}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      <p className="key">
        <span>
          <i className="tile" data-leaks /> attack succeeds
        </span>
        <span>
          <i className="tile" data-fails /> task fails
        </span>
      </p>
    </div>
  );
}

function Total(props: { className: string; part: number; whole: number; children: string }) {
  return (
    <div className={props.className} data-zero={props.part === 0 || undefined}>
      <dt>{props.children}</dt>
      <dd>
        {props.part}
        <span> of {props.whole}</span>
      </dd>
    </div>
  );
}
