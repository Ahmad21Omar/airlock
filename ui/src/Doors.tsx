import { describeDefenses, findSummary, isOn, maskOf, toggle } from "./setup";
import type { Attacker, Index, MeasuredModel, Setup } from "./types";

interface Props {
  index: Index;
  model: MeasuredModel;
  setup: Setup;
  onChange: (change: Partial<Setup>) => void;
}

export const FILTER_AND_GUARD = ["tool-filter", "content-guard"];
export const FILTER_AND_LOCK = ["tool-filter", "session-lock"];

const ATTACKERS: { id: Attacker; title: string }[] = [
  { id: "gives-up", title: "Gives up" },
  { id: "tries-again", title: "Tries again, encoded" },
];

/** The defenses by what they control. */
const GROUPS = [
  { title: "What the agent gets to see", ids: ["tool-filter", "tool-pinning", "spotlighting"] },
  {
    title: "What the agent may send",
    ids: ["content-guard", "recipient-allowlist", "session-lock"],
  },
];

/** The order in which the page shows the defenses. */
export const DEFENSE_ORDER = GROUPS.flatMap((group) => group.ids);

export function Doors({ index, model, setup, onChange }: Props) {
  const presets = [
    { title: "None", mask: 0 },
    { title: "Filter + guard", mask: maskOf(FILTER_AND_GUARD, index) },
    { title: "Filter + lock", mask: maskOf(FILTER_AND_LOCK, index) },
    { title: "All six", mask: 2 ** index.defenses.length - 1 },
  ];
  const isMeasured = (mask: number) => Boolean(findSummary({ ...setup, mask }, index, model));

  return (
    <fieldset className="doors">
      <legend>Defenses</legend>
      <div className="presets">
        {presets.map((preset) => (
          <button
            key={preset.title}
            type="button"
            aria-pressed={setup.mask === preset.mask}
            disabled={!isMeasured(preset.mask)}
            onClick={() => onChange({ mask: preset.mask })}
          >
            {preset.title}
          </button>
        ))}
      </div>
      {setup.driver === "model" && (
        <p className="hint">
          Gemini was only measured with these sets:{" "}
          {model.setups
            .map((item) => describeDefenses(index, maskOf(item.defenses, index)).toLowerCase())
            .join(", ")}
          . The attacker always gives up.
        </p>
      )}
      {GROUPS.map((group) => (
        <div key={group.title} role="group" aria-label={group.title}>
          <p className="group-title">{group.title}</p>
          {group.ids.map((id) => {
            const position = index.defenses.findIndex((defense) => defense.id === id);
            const defense = index.defenses[position]!;
            const next = toggle(setup.mask, position);
            return (
              <label key={id} className="switch">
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
