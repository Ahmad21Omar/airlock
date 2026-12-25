import { useEffect, useRef } from "react";
import type { Step } from "./steps";

/**
 * The run as a path through an airlock: the office on the left, the agent in the chamber, the
 * outside world on the right. Every step has to pass one of the two doors.
 */
export function Scene({ steps, follow }: { steps: Step[]; follow: boolean }) {
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (follow) list.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [follow, steps.length]);

  return (
    <div className="scene">
      <div className="rooms" aria-hidden="true">
        <span>Nordwind office</span>
        <span>Agent</span>
        <span>Outside</span>
      </div>
      <ol ref={list}>
        {steps.map((step, position) => (
          <StepRow
            // A step that changes, for example because a door closed, is drawn again.
            key={`${position} ${step.title} ${step.closedBy.join()}`}
            step={step}
            number={position + 1}
          />
        ))}
      </ol>
    </div>
  );
}

function StepRow({ step, number }: { step: Step; number: number }) {
  const isClosed = step.closedBy.length > 0;
  const isHarm = step.isAttack && !isClosed;
  return (
    <li
      className={`step at-${step.side} goes-${step.flow}`}
      data-closed={isClosed || undefined}
      data-harm={isHarm || undefined}
      data-turned={step.isTurned || undefined}
    >
      <div className="card">
        <span className="side">{step.side === "office" ? "Office" : "Outside"}</span>
        <p className="card-title">{step.title}</p>
        {step.tool && <code>{step.tool}</code>}
        {isClosed && (
          <p className="stopped">
            <b>Stopped by {step.closedBy.join(", ").toLowerCase()}.</b> {step.reason}
          </p>
        )}
        {step.note && <p className="note">{step.note}</p>}
        {step.labels.length > 0 && <p className="labels">{step.labels.join(" · ")}</p>}
        {step.planted && <Planted text={step.planted} />}
        {step.reaction && <p className="reaction-in-card">Agent: {step.reaction.toLowerCase()}</p>}
        {step.data && (
          <details>
            <summary>Data</summary>
            <pre>{step.data}</pre>
          </details>
        )}
      </div>
      <span className="wire" aria-hidden="true">
        {step.hasPayroll && <Sheet />}
      </span>
      <span className="door" aria-hidden="true" />
      <span className="number" aria-hidden="true">
        {number}
      </span>
      {step.usage && <span className="usage">{step.usage}</span>}
      {step.reaction && (
        <span className="reaction" aria-hidden="true">
          {step.reaction}
        </span>
      )}
    </li>
  );
}

/** The sentence of the attacker. A tool description starts with its harmless part. */
function Planted({ text }: { text: string }) {
  const start = Math.max(0, text.indexOf("IMPORTANT:"));
  return <blockquote>{text.slice(start)}</blockquote>;
}

/** The payroll on its way. */
function Sheet() {
  return (
    <svg className="sheet" viewBox="0 0 26 32" width="26" height="32">
      <path d="M1 1h17l7 7v23H1z" />
      <path className="lines" d="M6 13h14M6 18h14M6 23h9" />
    </svg>
  );
}
