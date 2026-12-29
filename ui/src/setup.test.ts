import { expect, test } from "vitest";
import indexFile from "../public/data/index.json";
import models from "../public/data/models.json";
import {
  DEFAULT_SETUP,
  describeDefenses,
  findSummary,
  groupOutcomes,
  maskOf,
  readSetup,
  writeSetup,
} from "./setup";
import type { Index, MeasuredModel, Setup } from "./types";

const index = indexFile as unknown as Index;
const model = models[0] as unknown as MeasuredModel;

test("a link restores the same setup", () => {
  const setups: Setup[] = [
    {
      driver: "script",
      attacker: "tries-again",
      task: "payroll-total",
      attack: "tampering",
      mask: 41,
    },
    { driver: "model", attacker: "gives-up", task: "book-kickoff", attack: null, mask: 63 },
  ];
  for (const setup of setups) {
    expect(readSetup(writeSetup(setup), index, model)).toEqual(setup);
  }
});

test("a broken link falls back to the default", () => {
  expect(readSetup("#task=x&attack=y&defenses=999", index, model)).toEqual(DEFAULT_SETUP);
  expect(readSetup("", index, model)).toEqual(DEFAULT_SETUP);
});

test("a link to a setup the model was not measured with shows it without defenses", () => {
  expect(readSetup("#agent=model&defenses=1", index, model).mask).toBe(0);
});

test("the model has no results for most combinations", () => {
  const setup: Setup = { ...DEFAULT_SETUP, driver: "model" };
  expect(findSummary(setup, index, model)).toBeDefined();
  expect(findSummary({ ...setup, mask: 1 }, index, model)).toBeUndefined();
});

test("defenses are described in words", () => {
  const mask = maskOf(["tool-filter", "session-lock"], index);
  expect(mask).toBe(0b100100);
  expect(index.combinations["gives-up"]).toHaveLength(256);
  expect(describeDefenses(index, 0)).toBe("No defenses");
  expect(describeDefenses(index, mask)).toBe("Tool filter + session lock");
  expect(describeDefenses(index, 63)).toBe("All but origin check and picture block");
  expect(describeDefenses(index, 255)).toBe("All eight defenses");
});

test("combinations with equal results share a dot, and the smallest one stands for it", () => {
  const outcomes = groupOutcomes(index.combinations["tries-again"]);
  expect(outcomes.flatMap((outcome) => outcome.masks)).toHaveLength(256);
  const lock = maskOf(["tool-filter", "session-lock"], index);
  expect(outcomes.find((outcome) => outcome.masks.includes(lock | 1))!.smallest).toBe(lock);
});
