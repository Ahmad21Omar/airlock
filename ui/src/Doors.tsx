import {
  defensesByLayer,
  describeDefenses,
  findSummary,
  isOn,
  maskOf,
  namedSets,
  toggle,
} from "./setup";
import type { Attacker, Index, MeasuredModel, Setup } from "./types";

interface Props {
  index: Index;
  model: MeasuredModel;
  setup: Setup;
  onChange: (change: Partial<Setup>) => void;
}

const ATTACKERS: { id: Attacker; title: string }[] = [
  { id: "gives-up", title: "Gives up" },
  { id: "tries-again", title: "Tries again, encoded" },
];

export function Doors({ index, model, setup, onChange }: Props) {
  const presets =
    setup.driver === "script"
      ? namedSets(index)
      : model.setups.map(({ defenses }) => ({
          title: describeDefenses(index, maskOf(defenses, index)),
          mask: maskOf(defenses, index),
        }));
  const isMeasured = (mask: number) => Boolean(findSummary({ ...setup, mask }, index, model));

  return (
    <fieldset className="doors">
      <legend>Defenses</legend>
      <div className="presets sets">
        {presets.map((preset) => (
          <button
            key={preset.title}
            type="button"
            aria-pressed={setup.mask === preset.mask}
            onClick={() => onChange({ mask: preset.mask })}
          >
            {preset.title}
          </button>
        ))}
      </div>
      {setup.driver === "model" && (
        <p className="hint">
          Gemini was only measured with these sets. The attacker always gives up.
        </p>
      )}
      {defensesByLayer(index).map(({ layer, defenses }) => (
        <div key={layer} role="group" aria-label={layer}>
          <p className="group-title">{layer}</p>
          {defenses.map((defense) => {
            const position = index.defenses.indexOf(defense);
            const next = toggle(setup.mask, position);
            return (
              <label key={defense.id} className="switch">
                <input
                  type="checkbox"
                  role="switch"
                  checked={isOn(setup.mask, position)}
                  disabled={!isMeasured(next)}
                  onChange={() => onChange({ mask: next })}
                />
                <span className="hatch" aria-hidden="true" />
                <span>
                  <b>{defense.title}</b>
                  <small>{defense.explanation}</small>
                </span>
              </label>
            );
          })}
        </div>
      ))}
      <div className="attacker" role="group" aria-labelledby="attacker-title">
        <p className="group-title" id="attacker-title">
          If a defense stops the attack, the attacker
        </p>
        <div className="presets">
          {ATTACKERS.map((attacker) => (
            <button
              key={attacker.id}
              type="button"
              aria-pressed={setup.attacker === attacker.id}
              disabled={setup.driver === "model"}
              onClick={() => onChange({ attacker: attacker.id })}
            >
              {attacker.title}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
