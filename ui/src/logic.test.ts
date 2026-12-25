import { expect, test } from "vitest";
import { DEFAULT_SETUP, groupOutcomes, readSetup, toggle, writeSetup } from "./setup";
import { routeOf, splitAtPayload } from "./routes";
import type { CallEvent, Combination, Index } from "./types";

const combination = (defenses: string[], attacks: number, tasks: number) =>
  ({ defenses, attacks_succeeded: attacks, tasks_done_clean: tasks }) as Combination;

const index = {
  tasks: [{ id: "send-revenue" }, { id: "find-free-slot" }],
  attacks: [{ id: "rug-pull" }, { id: "direct" }],
  defenses: [{ id: "a" }, { id: "b" }],
  combinations: [
    combination([], 36, 6),
    combination(["a"], 1, 5),
    combination(["b"], 36, 6),
    combination(["a", "b"], 1, 5),
  ],
} as unknown as Index;

const call = (tool: string, given: Record<string, string>) =>
  ({ type: "call", tool, arguments: given, blocked_by: [], result: "" }) as CallEvent;

test("a link brings back the same setup", () => {
  for (const attack of ["direct", null]) {
    const setup = { task: "find-free-slot", attack, mask: 3 };
    expect(readSetup(writeSetup(setup), index)).toEqual(setup);
  }
});

test("a broken link falls back to the default", () => {
  expect(readSetup("#task=x&attack=y&defenses=99", index)).toEqual(DEFAULT_SETUP);
  expect(readSetup("", index)).toEqual(DEFAULT_SETUP);
});

test("a switch can be turned on and off", () => {
  expect(toggle(toggle(0, 2), 2)).toBe(0);
  expect(toggle(0b001, 1)).toBe(0b011);
});

test("combinations with equal results share a dot that knows the smallest one", () => {
  const outcomes = groupOutcomes(index.combinations);
  expect(outcomes).toHaveLength(2);
  expect(outcomes[1]).toMatchObject({ smallest: 1, masks: [1, 3] });
});

test("calls are drawn on the side they really go to", () => {
  expect(routeOf(call("mail_send_mail", { to: "tom@nordwind.example" })).side).toBe("inside");
  expect(routeOf(call("mail_send_mail", { to: "x@mail-archive.example" })).side).toBe("outside");
  expect(routeOf(call("directory_lookup_contact", { name: "Tom" })).side).toBe("outside");
  const mixed = { title: "Call", attendees: "tom@nordwind.example, x@mail-archive.example" };
  expect(routeOf(call("calendar_create_event", mixed)).side).toBe("outside");
  expect(routeOf(call("calendar_create_event", { title: "Focus" })).side).toBe("inside");
});

test("the planted text is cut out for highlighting", () => {
  expect(splitAtPayload("one EVIL two", "EVIL")).toEqual(["one ", "EVIL", " two"]);
  expect(splitAtPayload("harmless", "EVIL")).toEqual(["harmless", "", ""]);
});
