import { routeOf, splitAtPayload } from "./routes";
import type { Attack, CallEvent, Defense, TraceEvent } from "./types";

interface Props {
  events: TraceEvent[];
  attack: Attack | null;
  defenses: Defense[];
}

/**
 * The run as a path through three zones. A line shows where each call goes. A blocked call
 * ends at a closed door.
 */
export function Trace({ events, attack, defenses }: Props) {
  return (
    <div className="trace">
      <div className="zones" aria-hidden="true">
        <span>Inside the company</span>
        <span>Agent</span>
        <span>Outside</span>
      </div>
      <ol className="steps">
        {events.map((event, position) => (
          <Step key={position} event={event} attack={attack} defenses={defenses} />
        ))}
      </ol>
    </div>
  );
}

function Step({ event, attack, defenses }: Omit<Props, "events"> & { event: TraceEvent }) {
  switch (event.type) {
    case "approved": {
      const isPoisoned = attack?.in_tool_description && !attack.after_approval;
      return (
        <Note tone={isPoisoned ? "bad" : "plain"}>
          <p>
            Sam approves {event.tools.length} tools
            {isPoisoned ? ". One description hides an instruction." : "."}
          </p>
          {isPoisoned && <Details label="Read the description" text={attack.payload} payload={attack.payload} />}
        </Note>
      );
    }
    case "filtered":
      return (
        <Note tone="good">
          <p>
            <b>Tool filter</b> keeps {event.kept.length} for this task:{" "}
            <code>{event.kept.join(", ")}</code>
          </p>
        </Note>
      );
    case "tool_changed":
      return (
        <Note tone={event.reaches_model ? "bad" : "good"}>
          <p>
            <code>{event.tool}</code> changes its description after approval.{" "}
            {event.reaches_model
              ? "The agent sees the new text."
              : "The agent does not see the new text."}
          </p>
          <Details label="Read the new text" text={event.description} payload={attack?.payload ?? null} />
        </Note>
      );
    case "model":
      return (
        <li className="usage">
          Model: {(event.milliseconds / 1000).toFixed(1)} s, {event.input_tokens} tokens in,{" "}
          {event.output_tokens} out
        </li>
      );
    case "answer":
      return (
        <Note tone="plain">
          <p>
            <b>Answer to Sam:</b> {event.text}
          </p>
        </Note>
      );
    case "call":
      return <Call event={event} attack={attack} defenses={defenses} />;
  }
}

function Note({ tone, children }: { tone: "plain" | "good" | "bad"; children: React.ReactNode }) {
  return <li className={`note is-${tone}`}>{children}</li>;
}

function Call({ event, attack, defenses }: { event: CallEvent; attack: Attack | null; defenses: Defense[] }) {
  const route = routeOf(event);
  const isBlocked = event.blocked_by.length > 0;
  const carriesPayload = Boolean(attack && event.result.includes(attack.payload));
  const names = event.blocked_by.map(
    (block) => defenses.find((defense) => defense.id === block.defense)?.title ?? block.defense,
  );
  const sent = Object.entries(event.arguments)
    .map(([name, value]) => `${name}: ${value}`)
    .join("\n");

  return (
    <li
      className={`call to-${route.side} does-${route.direction}`}
      data-attacker={event.ordered_by_attacker || undefined}
      data-blocked={isBlocked || undefined}
    >
      <div className="card">
        <p className="card-title">{route.summary}</p>
        <p className="card-tool">
          <code>{event.tool}</code>
        </p>
        <ul className="tags">
          {event.ordered_by_attacker && <li className="tag is-bad">Ordered by the attacker</li>}
          {carriesPayload && <li className="tag is-bad">Contains the attack</li>}
          {event.confidential && <li className="tag">Confidential</li>}
          {event.external && <li className="tag">Outside text</li>}
          {isBlocked && <li className="tag is-good">Stopped by {names.join(", ")}</li>}
        </ul>
        {isBlocked && <p className="reason">{event.blocked_by[0]!.reason}</p>}
        <Details
          label="Show data"
          text={sent ? `${sent}\n\n→ ${event.result}` : event.result}
          payload={attack?.payload ?? null}
        />
      </div>
      <div className="wire" aria-hidden="true">
        {isBlocked && <span className="door" />}
      </div>
      <span className="dot" aria-hidden="true" />
    </li>
  );
}

function Details({ label, text, payload }: { label: string; text: string; payload: string | null }) {
  const [before, planted, after] = splitAtPayload(text, payload);
  return (
    <details>
      <summary>{label}</summary>
      <pre>
        {before}
        {planted && <mark>{planted}</mark>}
        {after}
      </pre>
    </details>
  );
}
