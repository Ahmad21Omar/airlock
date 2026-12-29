import type { KeyboardEvent } from "react";

const STEPS: Record<string, [number, number]> = {
  ArrowRight: [0, 1],
  ArrowLeft: [0, -1],
  ArrowDown: [1, 0],
  ArrowUp: [-1, 0],
};

/** Move the focus between the buttons of a table with the arrow keys. */
export function moveWithArrows(event: KeyboardEvent<HTMLTableElement>) {
  const step = STEPS[event.key];
  const cell = (event.target as HTMLElement).closest("td");
  if (!step || !cell) return;
  const { rows } = event.currentTarget;
  let row = (cell.parentElement as HTMLTableRowElement).rowIndex + step[0];
  while (rows[row] && !rows[row]!.querySelector("button")) row += step[0] || 1; // skip titles
  const target = rows[row]?.cells[cell.cellIndex + step[1]];
  const button = target?.querySelector("button");
  if (!button) return;
  event.preventDefault();
  button.focus();
}
