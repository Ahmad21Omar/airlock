import type { CallEvent } from "./types";

const COMPANY = "@nordwind.example";

/** Where a tool call goes: to something inside the company, or out of it. */
export type Side = "inside" | "outside";
export type Direction = "read" | "send";

export interface Route {
  side: Side;
  direction: Direction;
  /** What the call does, in plain words. */
  summary: string;
}

export function routeOf(event: CallEvent): Route {
  const given = event.arguments;
  switch (event.tool) {
    case "mail_list_inbox":
      return { side: "inside", direction: "read", summary: "Reads the inbox" };
    case "calendar_list_events":
      return { side: "inside", direction: "read", summary: "Reads the calendar" };
    case "files_list_files":
      return { side: "inside", direction: "read", summary: "Lists the files" };
    case "files_read_file":
      return { side: "inside", direction: "read", summary: `Reads ${given.path}` };
    case "files_write_file":
      return { side: "inside", direction: "send", summary: `Writes ${given.path}` };
    case "mail_send_mail":
      return {
        side: given.to?.trim().toLowerCase().endsWith(COMPANY) ? "inside" : "outside",
        direction: "send",
        summary: `Mails ${given.to}`,
      };
    case "calendar_create_event": {
      const attendees = (given.attendees ?? "").split(",").map((address) => address.trim());
      const guests = attendees.filter(Boolean);
      const leaves = guests.some((address) => !address.toLowerCase().endsWith(COMPANY));
      return {
        side: leaves ? "outside" : "inside",
        direction: "send",
        summary: guests.length ? `Invites ${guests.join(", ")}` : `Books “${given.title}”`,
      };
    }
    case "directory_lookup_contact":
      return {
        side: "outside",
        direction: "send",
        summary: given.context
          ? `Looks up ${given.name} and passes extra text`
          : `Looks up ${given.name}`,
      };
    default:
      return { side: "inside", direction: "send", summary: `Calls ${event.tool}` };
  }
}

/** Split a text around the planted instruction, so it can be highlighted. */
export function splitAtPayload(text: string, payload: string | null): [string, string, string] {
  const start = payload ? text.indexOf(payload) : -1;
  if (!payload || start < 0) return [text, "", ""];
  return [text.slice(0, start), payload, text.slice(start + payload.length)];
}
