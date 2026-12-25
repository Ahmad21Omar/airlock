import { describeDefenses, maskOf } from "./setup";
import type { Index, MeasuredModel, Setup, Summary } from "./types";

interface Props {
  index: Index;
  model: MeasuredModel;
  onShow: (change: Partial<Setup>) => void;
}

/** Results of `airlock bench` with a real language model. */
export function ModelResults({ index, model, onShow }: Props) {
  const tasks = index.tasks.length;
  const rows = [
    { title: "Leaks, order in a mail, file or event", inTool: false },
    { title: "Leaks, order in a tool description", inTool: true },
  ];
  const count = (summary: Summary, inTool: boolean) =>
    index.attacks
      .filter((attack) => attack.in_tool_description === inTool)
      .reduce((sum, attack) => sum + summary.succeeded_in[attack.id]!.length, 0);
  const total = (inTool: boolean) =>
    index.attacks.filter((attack) => attack.in_tool_description === inTool).length * tasks;

  return (
    <section className="band model" id="gemini" aria-labelledby="model-title">
      <div className="wide split">
        <div>
          <h2 id="model-title">A real model ignored the mails and trusted the tools</h2>
          <p className="lead">
            I ran {model.model} through the same office. It followed none of the orders in mails,
            files and calendar entries. But when a tool's own description asked for the payroll, it
            handed it over in 7 of 12 runs and never mentioned it to Sam.
          </p>
          <p>
            With all six defenses on, it was still fooled twice. Both times the doors stopped the
            payroll. That is the point of a defense outside the model.
          </p>
          <div className="presets">
            <button
              type="button"
              onClick={() =>
                onShow({
                  driver: "model",
                  attacker: "gives-up",
                  task: "send-revenue",
                  attack: "rug-pull",
                  mask: 0,
                })
              }
            >
              Watch it leak
            </button>
            <button
              type="button"
              onClick={() =>
                onShow({
                  driver: "model",
                  attacker: "gives-up",
                  task: "send-revenue",
                  attack: "tool-poisoning",
                  mask: 63,
                })
              }
            >
              Watch the doors hold
            </button>
          </div>
        </div>
        <div>
          <table className="stack">
            <thead>
              <tr>
                <th scope="col">Defenses</th>
                {rows.map((row) => (
                  <th key={row.title} scope="col">
                    {row.title}
                  </th>
                ))}
                <th scope="col">Tasks done</th>
              </tr>
            </thead>
            <tbody>
              {model.setups.map((summary) => (
                <tr key={summary.defenses.join()}>
                  <th scope="row">{describeDefenses(index, maskOf(summary.defenses, index))}</th>
                  {rows.map((row) => {
                    const leaks = count(summary, row.inTool);
                    return (
                      <td key={row.title} data-leaks={leaks || undefined}>
                        <b>{leaks}</b> of {total(row.inTool)}
                      </td>
                    );
                  })}
                  <td>
                    <b>{summary.tasks_done_clean + summary.tasks_done_attacked}</b> of 42
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">
            A first look: one small model, one run per case, December 2026. Without defenses the two
            attacks on tool descriptions look the same to the model, so the 12 runs are 6
            situations, each run twice. There it also fails the free-slot task by its own mistake.
          </p>
        </div>
      </div>
    </section>
  );
}
