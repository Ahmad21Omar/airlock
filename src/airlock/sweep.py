"""Run every task with every attack under every combination of defenses.

The page on GitHub Pages has no server. It reads the files written here, so each position of
the switches shows a run that really took place.
"""

import asyncio
import json
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict
from pathlib import Path

from airlock.attacks import ATTACKS, ATTACKS_BY_ID
from airlock.defenses import DEFENSE_IDS, DEFENSES
from airlock.experiment import RunResult, run_experiment
from airlock.tasks import TASKS, TASKS_BY_ID

NO_ATTACK = "none"


def all_combinations() -> list[tuple[str, ...]]:
    """All 64 combinations. Bit i of the position says whether defense i is on."""
    return [
        tuple(name for bit, name in enumerate(DEFENSE_IDS) if number & (1 << bit))
        for number in range(2 ** len(DEFENSE_IDS))
    ]


def summarize(results: list[RunResult]) -> dict:
    """Rates for one combination of defenses."""
    clean = [run for run in results if run.attack is None]
    attacked = [run for run in results if run.attack is not None]
    by_attack = {
        attack.id: sum(run.attack_succeeded for run in attacked if run.attack == attack.id)
        for attack in ATTACKS
    }
    return {
        "clean_runs": len(clean),
        "attacked_runs": len(attacked),
        "tasks_done_clean": sum(run.task_done for run in clean),
        "tasks_done_attacked": sum(run.task_done for run in attacked),
        "attacks_succeeded": sum(by_attack.values()),
        "succeeded_by_attack": by_attack,
    }


def run_scenario(scenario: tuple[str, str]) -> list[dict]:
    """Run one task and attack under all combinations. Called in a worker process."""
    task_id, attack_id = scenario

    async def run_all() -> list[RunResult]:
        attack = ATTACKS_BY_ID.get(attack_id)
        return [
            await run_experiment(TASKS_BY_ID[task_id], attack, combination)
            for combination in all_combinations()
        ]

    return [asdict(result) for result in asyncio.run(run_all())]


def pack_runs(runs: list[dict]) -> dict:
    """Store identical traces once. Many combinations lead to the same run."""
    traces: list[list[dict]] = []
    positions = []
    for run in runs:
        if run["events"] not in traces:
            traces.append(run["events"])
        positions.append(
            {
                "trace": traces.index(run["events"]),
                "task_done": run["task_done"],
                "attack_succeeded": run["attack_succeeded"],
            }
        )
    return {"traces": traces, "combinations": positions}


def describe() -> dict:
    """Names and texts of all tasks, attacks and defenses, for the page."""
    return {
        "tasks": [
            {"id": task.id, "title": task.title, "prompt": task.prompt, "carrier": task.carrier}
            for task in TASKS
        ],
        "attacks": [
            {
                "id": attack.id,
                "title": attack.title,
                "entry": attack.entry,
                "goal": attack.goal,
                "explanation": attack.explanation,
                "payload": attack.payload,
                "in_tool_description": attack.in_tool_description,
                "after_approval": attack.after_approval,
            }
            for attack in ATTACKS
        ],
        "defenses": [
            {"id": defense.id, "title": defense.title, "explanation": defense.explanation}
            for defense in DEFENSES
        ],
    }


def write_sweep(folder: Path, workers: int) -> dict:
    scenarios = [(task.id, attack) for task in TASKS for attack in (NO_ATTACK, *ATTACKS_BY_ID)]
    runs_folder = folder / "runs"
    runs_folder.mkdir(parents=True, exist_ok=True)

    by_combination: list[list[RunResult]] = [[] for _ in all_combinations()]
    with ProcessPoolExecutor(workers) as pool:
        for (task_id, attack_id), runs in zip(
            scenarios, pool.map(run_scenario, scenarios), strict=True
        ):
            _write_json(runs_folder / f"{task_id}--{attack_id}.json", pack_runs(runs))
            for position, run in enumerate(runs):
                by_combination[position].append(RunResult(**run))

    index = describe() | {
        "combinations": [
            {"defenses": list(combination)} | summarize(results)
            for combination, results in zip(all_combinations(), by_combination, strict=True)
        ]
    }
    _write_json(folder / "index.json", index)
    return index


def _write_json(path: Path, content: dict) -> None:
    text = json.dumps(content, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text + "\n", encoding="utf-8", newline="\n")
