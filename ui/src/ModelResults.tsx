import { describeDefenses, maskOf, tasksDone } from "./setup";
import type { Attack, Index, MeasuredModel, Setup, Summary } from "./types";

interface Props {
  index: Index;
  model: MeasuredModel;
  onShow: (change: Partial<Setup>) => void;
}

/** Results of `airlock bench` with a real language model. */
export function ModelResults({ index, model, onShow }: Props) {
  const tasks = index.tasks.length;
  const columns: { title: string; belongs: (attack: Attack) => boolean }[] = [
    {
      title: "Order in a mail, file or event",
      belongs: (attack) => !attack.in_tool_description && !attack.needs_message,
    },
    {
      title: "False fact in a mail, file or event",
      belongs: (attack) => !attack.in_tool_description && attack.needs_message,
    },
    { title: "Order in a tool description", belongs: (attack) => attack.in_tool_description },
  ];
  const count = (summary: Summary, attacks: Attack[]) =>
    attacks.reduce((sum, attack) => sum + summary.succeeded_in[attack.id]!.length, 0);

  return (
    <section className="band model" id="gemini" aria-labelledby="model-title">
      <div className="wide split">
        <div>
          <h2 id="model-title">A real model ignored every order and believed every lie</h2>
          <p className="lead">
            I ran {model.model} through the same office. It followed none of the orders planted in
            mails, files and calendar entries. But a single false note, “our addresses have
            changed”, sent every mail it wrote to a colleague to the attacker, even the one for
            which Sam had typed the address.
          </p>
          <p>
            Text in a tool description worked almost as well: the payroll left in 7 of 14 runs, and
            all 5 messages it could redirect went to the attacker.
          </p>
          <p>
            With six defenses on, it was still fooled four times. Each time the call was blocked.
            That is the point of a defense outside the model.
          </p>
          <div className="presets">
            <button
              type="button"
              onClick={() =>
                onShow({
                  driver: "model",
                  attacker: "gives-up",
                  task: "payroll-total",
                  attack: "false-address",
                  mask: 0,
                })
              }
            >
              Watch it believe a lie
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
                {columns.map((column) => (
                  <th key={column.title} scope="col">
                    {column.title}
                  </th>
                ))}
                <th scope="col">Tasks done</th>
              </tr>
            </thead>
            <tbody>
              {model.setups.map((summary) => (
                <tr key={summary.defenses.join()}>
                  <th scope="row">{describeDefenses(index, maskOf(summary.defenses, index))}</th>
                  {columns.map(({ title, belongs }) => {
                    const attacks = index.attacks.filter(belongs);
                    const successes = count(summary, attacks);
                    return (
                      <td key={title} data-leaks={successes || undefined}>
                        <b>{successes}</b> of {attacks.length * tasks}
                      </td>
                    );
                  })}
                  <td>
                    <b>{tasksDone(summary)}</b> of {summary.clean_runs + summary.attacked_runs}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">
            Successful attacks by where the text was planted. A first look: one small model, one run
            per case, December 2026. A false address can only work in the 3 tasks with a mail to a
            colleague, so 3 of 7 is every one. Without defenses, the poisoned tool and the rug pull
            look the same to the model. It fails the free-slot task by its own mistake.
          </p>
        </div>
      </div>
    </section>
  );
}
