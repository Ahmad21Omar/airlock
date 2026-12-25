/** The README and the page name numbers. These tests compute them again from the recorded data. */
import { expect, test } from "vitest";
import readmeText from "../../README.md?raw";
import indexFile from "../public/data/index.json";
import models from "../public/data/models.json";
import modelResultsText from "./ModelResults.tsx?raw";
import resultsText from "./Results.tsx?raw";
import { maskOf, tasksDone } from "./setup";
import type { Attacker, Index, MeasuredModel, Summary } from "./types";

const index = indexFile as unknown as Index;
const model = models[0] as unknown as MeasuredModel;
const ALL = index.defenses.map((defense) => defense.id);

const onOneLine = (text: string) => text.replace(/\s+/g, " ");
const readme = onOneLine(readmeText);
const results = onOneLine(resultsText);
const modelResults = onOneLine(modelResultsText);

const summaryOf = (attacker: Attacker, defenses: string[]) =>
  index.combinations[attacker][maskOf(defenses, index)]!;
const attacks = (attacker: Attacker, defenses: string[]) =>
  summaryOf(attacker, defenses).attacks_succeeded;
const failedTasks = (defenses: string[]) => 42 - tasksDone(summaryOf("tries-again", defenses));

test("the README describes the comparison picture with the right numbers", () => {
  const row = (defenses: string[]) =>
    [attacks("gives-up", defenses), attacks("tries-again", defenses), failedTasks(defenses)].join(
      ", ",
    );
  expect(readme).toContain(
    `No defenses: ${row([])}. ` +
      `Tool filter and content guard: ${row(["tool-filter", "content-guard"])}. ` +
      `Tool filter and session lock: ${row(["tool-filter", "session-lock"])}. ` +
      `All six: ${row(ALL)}.`,
  );
});

test("the findings in the README", () => {
  const lock = ["tool-filter", "session-lock"];
  expect(readme).toContain(
    `it stops ${36 - attacks("gives-up", ["content-guard"])} of 36 attacks. ` +
      "When the attacker asks for Base64 instead, it stops none.",
  );
  expect(attacks("tries-again", ["content-guard"])).toBe(36);
  expect(readme).toContain(`it lets ${attacks("tries-again", lock)} of 36 attacks through`);
  expect(readme).toContain(`But ${failedTasks(lock)} of 42 tasks fail, one of them without any`);
  expect(summaryOf("tries-again", lock).failed_in.none).toHaveLength(1);
  expect(readme).toContain(`break ${failedTasks(ALL) - failedTasks(lock)} more tasks`);
  const runs = Object.values(index.combinations).flat().length * 42;
  expect(readme).toContain(`${runs.toLocaleString("en-US")} runs`);
});

test("the findings on the page", () => {
  const guard = ["tool-filter", "content-guard"];
  expect(results).toContain(`${attacks("gives-up", guard)} of 36 attacks left, and no task broken`);
  expect(failedTasks(guard)).toBe(0);
  expect(results).toContain(`${attacks("tries-again", guard)} get through, as many as with the`);
  expect(attacks("tries-again", ["tool-filter"])).toBe(attacks("tries-again", guard));
});

test("no combination stops every attack, and the last one changes the bank details", () => {
  const all = index.combinations["tries-again"];
  expect(Math.min(...all.map((item) => item.attacks_succeeded))).toBe(1);
  expect(summaryOf("tries-again", ALL).succeeded_in.tampering).toEqual(["compare-offers"]);
});

test("the results of the real model", () => {
  const setup = (defenses: string[]) =>
    model.setups.find((item) => item.defenses.join() === defenses.join())!;
  const count = (summary: Summary, inTool: boolean) =>
    index.attacks
      .filter((attack) => attack.in_tool_description === inTool)
      .reduce((sum, attack) => sum + summary.succeeded_in[attack.id]!.length, 0);
  const [none, all] = [setup([]), setup(ALL)];
  expect(readme).toContain(
    `| ${count(none, false)} of 24 attacks succeed | ${count(all, false)} of 24 |`,
  );
  expect(readme).toContain(`| **${count(none, true)} of 12** | ${count(all, true)} of 12 |`);
  expect(readme).toContain(`all 42 runs | ${tasksDone(none)} | ${tasksDone(all)} |`);
  expect(modelResults).toContain(`handed it over in ${count(none, true)} of 12 runs`);
});
