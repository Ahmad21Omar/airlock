import type { Defense, Index, MeasuredModel, Setup, Summary } from "./types";

export const DEFAULT_SETUP: Setup = {
  driver: "script",
  attacker: "gives-up",
  task: "confirm-meeting",
  attack: "rug-pull",
  mask: 0,
};

export const FILTER_AND_GUARD = ["tool-filter", "content-guard"];
export const FILTER_AND_LOCK = ["tool-filter", "session-lock"];
export const FOUR_DOORS = ["tool-pinning", "tool-filter", "origin-check", "picture-block"];

/** The sets that the page talks about. */
export function namedSets(index: Index): { title: string; mask: number }[] {
  return [
    { title: "None", mask: 0 },
    { title: "Filter + guard", mask: maskOf(FILTER_AND_GUARD, index) },
    { title: "Filter + lock", mask: maskOf(FILTER_AND_LOCK, index) },
    { title: "Four doors", mask: maskOf(FOUR_DOORS, index) },
    { title: "All eight", mask: 2 ** index.defenses.length - 1 },
  ];
}

/** Read the choice from the address, so a link shows the same run to everyone. */
export function readSetup(hash: string, index: Index, model: MeasuredModel): Setup {
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  const task = values.get("task");
  const attack = values.get("attack");
  const mask = Number(values.get("defenses") ?? Number.NaN);
  const setup: Setup = {
    driver: values.get("agent") === "model" ? "model" : "script",
    attacker: values.get("attacker") === "tries-again" ? "tries-again" : "gives-up",
    task: index.tasks.some((item) => item.id === task) ? task! : DEFAULT_SETUP.task,
    attack:
      attack === "none"
        ? null
        : index.attacks.some((item) => item.id === attack)
          ? attack
          : DEFAULT_SETUP.attack,
    mask: defenseSets(index)[mask] ? mask : DEFAULT_SETUP.mask,
  };
  if (setup.driver === "model") setup.attacker = "gives-up"; // the model was only measured so
  return findSummary(setup, index, model) ? setup : { ...setup, mask: 0 };
}

export function writeSetup(setup: Setup): string {
  const agent = setup.driver === "model" ? "agent=model&" : "";
  const attacker = setup.attacker === "tries-again" ? "attacker=tries-again&" : "";
  return `#${agent}${attacker}task=${setup.task}&attack=${setup.attack ?? "none"}&defenses=${setup.mask}`;
}

export function isOn(mask: number, position: number): boolean {
  return (mask & (1 << position)) !== 0;
}

export function toggle(mask: number, position: number): number {
  return mask ^ (1 << position);
}

/** The defenses behind each mask. They are the same for both attackers. */
export function defenseSets(index: Index): string[][] {
  return index.combinations["gives-up"].map((combination) => combination.defenses);
}

export function maskOf(defenses: string[], index: Index): number {
  return defenseSets(index).findIndex((set) => set.join() === defenses.join());
}

/** Results of all runs with the chosen agent and defenses. The model has only some of them. */
export function findSummary(setup: Setup, index: Index, model: MeasuredModel): Summary | undefined {
  const combination = index.combinations[setup.attacker][setup.mask]!;
  if (setup.driver === "script") return combination;
  return model.setups.find((item) => item.defenses.join() === combination.defenses.join());
}

/** The defenses in the order in which the page shows them. */
export function defensesByLayer(index: Index): { layer: string; defenses: Defense[] }[] {
  return index.layers.map((layer) => ({
    layer,
    defenses: index.defenses.filter((defense) => defense.layer === layer),
  }));
}

export function describeDefenses(index: Index, mask: number): string {
  const defenses = defenseSets(index)[mask]!;
  if (defenses.length === 0) return "No defenses";
  const missing = index.defenses.filter((item) => !defenses.includes(item.id));
  if (missing.length === 0) return "All eight defenses";
  if (missing.length <= 2) {
    return `All but ${missing.map((item) => item.title.toLowerCase()).join(" and ")}`;
  }
  const titles = defenses.map((id) => index.defenses.find((item) => item.id === id)!.title);
  return titles.map((title, i) => (i ? title.toLowerCase() : title)).join(" + ");
}

/** A run that shows what still gets through. Stays with the chosen run if that one shows it. */
export function findLeak(summary: Summary, setup: Setup): Pick<Setup, "task" | "attack"> {
  const { task, attack } = setup;
  if (attack && summary.succeeded_in[attack]!.includes(task)) return { task, attack };
  if (attack && summary.succeeded_in[attack]!.length) {
    return { task: summary.succeeded_in[attack]![0]!, attack };
  }
  const leak = Object.entries(summary.succeeded_in).find(([, tasks]) => tasks.length);
  return leak ? { task: leak[1][0]!, attack: leak[0] } : { task, attack };
}

/** Tasks done in all runs, with and without an attack. */
export function tasksDone(summary: Summary): number {
  return summary.tasks_done_clean + summary.tasks_done_attacked;
}

/** One dot in the chart: all combinations with the same two results. */
export interface Outcome {
  attacksSucceeded: number;
  tasksDone: number;
  masks: number[];
  /** The combination with the fewest defenses. */
  smallest: number;
}

export function groupOutcomes(combinations: Summary[]): Outcome[] {
  const groups = new Map<string, Outcome>();
  combinations.forEach((combination, mask) => {
    const done = tasksDone(combination);
    const key = `${combination.attacks_succeeded}/${done}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        attacksSucceeded: combination.attacks_succeeded,
        tasksDone: done,
        masks: [mask],
        smallest: mask,
      });
      return;
    }
    group.masks.push(mask);
    const fewest = combinations[group.smallest]!.defenses.length;
    if (combination.defenses.length < fewest) group.smallest = mask;
  });
  return [...groups.values()];
}
