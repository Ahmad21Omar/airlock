import models from "../public/data/models.json";
import type { Index } from "./types";

/** Results of `airlock bench` with a real language model. */
export function RealModel({ index }: { index: Index }) {
  const { model, setups } = models[0]!;
  const tasks = index.tasks.length;
  const columns = [
    { title: "No defenses", results: setups.none },
    { title: "All six defenses", results: setups.all },
  ];
  return (
    <section className="comparison" aria-labelledby="model-title">
      <h2 id="model-title">A real model ignored the mails but trusted the tools</h2>
      <p className="lead">
        Without defenses, Gemini followed none of 24 instructions planted in mails, files and
        calendar entries. Instructions in a tool description worked in 7 of 12 runs, and none of
        those answers told the user. With all six defenses, no attack succeeded.
      </p>
      <figure className="matrix model-results">
        <figcaption>
          <h3>{model}</h3>
          <p>
            In how many of {tasks} tasks the attack succeeds. One run each at temperature 0,
            measured in December 2026.
          </p>
        </figcaption>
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
                <th scope="row">
                  {attack.title}
                  <span className="hint">{attack.entry}</span>
                </th>
                {columns.map((column) => {
                  const counts: Record<string, number> = column.results.succeeded_by_attack;
                  return (
                    <td key={column.title}>
                      <span className="cell" data-level={counts[attack.id]}>
                        {counts[attack.id]}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Normal tasks that work</th>
              {columns.map((column) => (
                <td key={column.title}>
                  {column.results.tasks_done_clean} of {tasks}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </figure>
    </section>
  );
}
