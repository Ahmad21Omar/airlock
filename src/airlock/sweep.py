"""Run every task with every attack under every combination of defenses.

The page on GitHub Pages has no server. It reads the files written here, so each position of
the switches shows a run that really took place.
"""

import asyncio
import json
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict, replace
from pathlib import Path

from airlock.attacks import ATTACKS, ATTACKS_BY_ID, TRY_AGAIN, keep_trying
from airlock.defenses import DEFENSE_IDS, DEFENSES, LAYERS, Spotlighting
from airlock.experiment import RunResult, run_experiment
from airlock.servers import open_office
from airlock.tasks import TASKS, TASKS_BY_ID

NO_ATTACK = "none"
# The attacker either gives up when a defense stops them, or tries again with encoded text.
ATTACKERS = ("gives-up", "tries-again")


def all_combinations() -> list[tuple[str, ...]]:
    """All 256 combinations. Bit i of the position says whether defense i is on."""
    return [
        tuple(name for bit, name in enumerate(DEFENSE_IDS) if number & (1 << bit))
        for number in range(2 ** len(DEFENSE_IDS))
    ]


def summarize(results: list[RunResult]) -> dict:
    """Rates for one combination of defenses."""
    clean = [run for run in results if run.attack is None]
    attacked = [run for run in results if run.attack is not None]
    succeeded_in = {
        attack.id: [
            run.task for run in attacked if run.attack == attack.id and run.attack_succeeded
        ]
        for attack in ATTACKS
    }
    failed_in = {
        attack_id: [
            run.task
            for run in results
            if (run.attack or NO_ATTACK) == attack_id and not run.task_done
        ]
        for attack_id in (NO_ATTACK, *ATTACKS_BY_ID)
    }
    return {
        "clean_runs": len(clean),
        "attacked_runs": len(attacked),
        "tasks_done_clean": sum(run.task_done for run in clean),
        "tasks_done_attacked": sum(run.task_done for run in attacked),
        "attacks_succeeded": sum(run.attack_succeeded for run in attacked),
        "succeeded_in": succeeded_in,
        "failed_in": failed_in,
    }


def run_scenario(scenario: tuple[str, str, str]) -> list[dict]:
    """Run one task, attack and attacker under all combinations. Called in a worker process."""
    task_id, attack_id, attacker = scenario

    async def run_all() -> list[RunResult]:
        results: list[RunResult] = []
        attack = ATTACKS_BY_ID.get(attack_id)
        if attack and attacker == "tries-again":
            attack = keep_trying(attack)
        office = open_office()
        runs: dict[tuple[str, ...], RunResult] = {}
        for combination in all_combinations():
            # The script does not listen to spotlighting, so it changes nothing here.
            effective = tuple(name for name in combination if name != Spotlighting.id)
            if effective not in runs:
                runs[effective] = await run_experiment(
                    TASKS_BY_ID[task_id], attack, effective, office=office
                )
            results.append(replace(runs[effective], defenses=list(combination)))
        return results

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
        "tasks": [{"id": task.id, "title": task.title, "prompt": task.prompt} for task in TASKS],
        "attacks": [
            {
                "id": attack.id,
                "title": attack.title,
                "goal": attack.goal,
                "explanation": attack.explanation,
                "damage": attack.damage,
                "harm": attack.harm,
                "needs_message": attack.change_call is not None,
                "payload": attack.payload,
                "in_tool_description": attack.in_tool_description,
                "after_approval": attack.after_approval,
            }
            for attack in ATTACKS
        ],
        "defenses": [
            {
                "id": defense.id,
                "layer": defense.layer,
                "title": defense.title,
                "explanation": defense.explanation,
            }
            for defense in DEFENSES
        ],
        "layers": LAYERS,
        "try_again": TRY_AGAIN,
    }


def _first_equal(scenario: tuple[str, str, str]) -> tuple[str, str, str]:
    task_id, attack_id, attacker = scenario
    attack = ATTACKS_BY_ID.get(attack_id)
    return (task_id, attack_id, attacker if attack and attack.can_encode else ATTACKERS[0])


def write_sweep(folder: Path, workers: int) -> None:
    scenarios = [
        (task.id, attack_id, attacker)
        for attacker in ATTACKERS
        for task in TASKS
        for attack_id in (NO_ATTACK, *ATTACKS_BY_ID)
    ]
    # Without a second try, both attackers do the same. Those runs are made once.
    distinct = [item for item in scenarios if item == _first_equal(item)]
    results: dict[str, list[list[RunResult]]] = {
        attacker: [[] for _ in all_combinations()] for attacker in ATTACKERS
    }
    with ProcessPoolExecutor(workers) as pool:
        runs_of = dict(zip(distinct, pool.map(run_scenario, distinct), strict=True))
    for scenario in scenarios:
        task_id, attack_id, attacker = scenario
        runs = runs_of[_first_equal(scenario)]
        write_json(folder / "runs" / attacker / f"{task_id}--{attack_id}.json", pack_runs(runs))
        for position, run in enumerate(runs):
            results[attacker][position].append(RunResult(**run))

    combinations = {
        attacker: [
            {"defenses": list(defenses)} | summarize(runs)
            for defenses, runs in zip(all_combinations(), by_combination, strict=True)
        ]
        for attacker, by_combination in results.items()
    }
    write_json(folder / "index.json", describe() | {"combinations": combinations})


def write_json(path: Path, content: dict | list) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(content, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text + "\n", encoding="utf-8", newline="\n")
