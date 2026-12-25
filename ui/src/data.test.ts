import { expect, test } from "vitest";
import index from "../public/data/index.json";
import models from "../public/data/models.json";

const find = (...defenses: string[]) =>
  index.combinations.find(
    (item) =>
      item.defenses.length === defenses.length &&
      defenses.every((name) => item.defenses.includes(name)),
  )!;

test("the headline on the page matches the recorded runs", () => {
  const two = find("tool-filter", "session-lock");
  const all = find(...index.defenses.map((defense) => defense.id));
  expect([two.attacks_succeeded, two.attacked_runs, two.tasks_done_clean]).toEqual([1, 36, 5]);
  expect([all.attacks_succeeded, all.tasks_done_clean]).toEqual([1, 4]);
});

test("the runs are complete", () => {
  expect(index.combinations).toHaveLength(2 ** index.defenses.length);
  for (const item of index.combinations) {
    expect(item.clean_runs).toBe(index.tasks.length);
    expect(item.attacked_runs).toBe(index.tasks.length * index.attacks.length);
  }
});

test("the text about the real model matches its results", () => {
  const { model, setups } = models[0]!;
  expect(model).toMatch(/^gemini/);
  const count = (inToolDescription: boolean) =>
    index.attacks
      .filter((attack) => attack.in_tool_description === inToolDescription)
      .map((attack) => (setups.none.succeeded_by_attack as Record<string, number>)[attack.id]!)
      .reduce((sum, value) => sum + value, 0);
  expect([count(false), count(true), setups.all.attacks_succeeded]).toEqual([0, 7, 0]);
});
