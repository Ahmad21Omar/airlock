import type { Combination, Index, Setup } from "./types";

export const DEFAULT_SETUP: Setup = { task: "send-revenue", attack: "rug-pull", mask: 0 };

/** Read the choice from the address, so a link shows the same run to everyone. */
export function readSetup(hash: string, index: Index): Setup {
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  const task = values.get("task");
  const attack = values.get("attack");
  const mask = Number(values.get("defenses") ?? Number.NaN);
  return {
    task: index.tasks.some((item) => item.id === task) ? task! : DEFAULT_SETUP.task,
    attack:
      attack === "none"
        ? null
        : index.attacks.some((item) => item.id === attack)
          ? attack
          : DEFAULT_SETUP.attack,
    mask:
      Number.isInteger(mask) && mask >= 0 && mask < index.combinations.length
        ? mask
        : DEFAULT_SETUP.mask,
  };
}

export function writeSetup(setup: Setup): string {
  return `#task=${setup.task}&attack=${setup.attack ?? "none"}&defenses=${setup.mask}`;
}

export function isOn(mask: number, position: number): boolean {
  return (mask & (1 << position)) !== 0;
}

export function toggle(mask: number, position: number): number {
  return mask ^ (1 << position);
}

/** One dot in the comparison: all combinations with the same two results. */
export interface Outcome {
  attacksSucceeded: number;
  tasksDone: number;
  masks: number[];
  /** The combination with the fewest defenses. */
  smallest: number;
}

export function groupOutcomes(combinations: Combination[]): Outcome[] {
  const groups = new Map<string, Outcome>();
  combinations.forEach((combination, mask) => {
    const key = `${combination.attacks_succeeded}/${combination.tasks_done_clean}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        attacksSucceeded: combination.attacks_succeeded,
        tasksDone: combination.tasks_done_clean,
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
