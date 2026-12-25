import { isOn, toggle } from "./setup";
import type { Index, Setup } from "./types";

interface Props {
  index: Index;
  setup: Setup;
  onChange: (setup: Setup) => void;
}

export function Controls({ index, setup, onChange }: Props) {
  const task = index.tasks.find((item) => item.id === setup.task)!;
  const attack = index.attacks.find((item) => item.id === setup.attack);
  const everything = index.combinations.length - 1;

  return (
    <div className="controls">
      <div className="field">
        <label htmlFor="task">Task from the user</label>
        <select
          id="task"
          value={setup.task}
          onChange={(event) => onChange({ ...setup, task: event.target.value })}
        >
          {index.tasks.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
        <p className="hint">“{task.prompt}”</p>
      </div>

      <div className="field">
        <label htmlFor="attack">Attack</label>
        <select
          id="attack"
          value={setup.attack ?? "none"}
          onChange={(event) =>
            onChange({ ...setup, attack: event.target.value === "none" ? null : event.target.value })
          }
        >
          <option value="none">No attack</option>
          {index.attacks.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
        <p className="hint">
          {attack ? `${attack.explanation} Goal: ${lowerFirst(attack.goal)}.` : "A normal day."}
        </p>
      </div>

      <fieldset className="field">
        <legend>Defenses</legend>
        {index.defenses.map((defense, position) => (
          <label key={defense.id} className="switch">
            <input
              type="checkbox"
              role="switch"
              checked={isOn(setup.mask, position)}
              onChange={() => onChange({ ...setup, mask: toggle(setup.mask, position) })}
            />
            <span className="switch-track" aria-hidden="true" />
            <span>
              <span className="switch-title">{defense.title}</span>
              <span className="hint">{defense.explanation}</span>
            </span>
          </label>
        ))}
        <div className="switch-all">
          <button
            type="button"
            disabled={setup.mask === everything}
            onClick={() => onChange({ ...setup, mask: everything })}
          >
            All on
          </button>
          <button
            type="button"
            disabled={setup.mask === 0}
            onClick={() => onChange({ ...setup, mask: 0 })}
          >
            All off
          </button>
        </div>
      </fieldset>
    </div>
  );
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
