"""Measure a real language model. Finished runs are saved, so a stopped bench can go on.

Free API plans have daily limits. Run the same command again the next day and only the
missing runs are made.
"""

import json
from dataclasses import asdict
from pathlib import Path

from airlock.attacks import ATTACKS
from airlock.brains import LanguageModelBrain, load_model
from airlock.defenses import DEFENSE_IDS
from airlock.experiment import RunResult, run_experiment
from airlock.sweep import NO_ATTACK, summarize, write_json
from airlock.tasks import TASKS

SETUPS: dict[str, tuple[str, ...]] = {
    "none": (),
    **{name: (name,) for name in DEFENSE_IDS},
    "filter-guard": ("tool-filter", "content-guard"),
    "filter-lock": ("tool-filter", "session-lock"),
    "first-six": DEFENSE_IDS[:6],  # without the origin check and the picture block
    "all": DEFENSE_IDS,
}


def result_file(folder: Path, model: str) -> Path:
    model = model.partition(":")[2]
    safe_name = "".join(letter if letter.isalnum() or letter in "-." else "_" for letter in model)
    return folder / f"{safe_name}.jsonl"


def read_results(path: Path) -> list[RunResult]:
    if not path.exists():
        return []
    lines = path.read_text(encoding="utf-8").splitlines()
    return [RunResult(**json.loads(line)) for line in lines if line]


async def run_bench(model: str, setups: list[str], folder: Path, requests_per_minute: float):
    """Run all missing combinations of task, attack and setup. Stops at the first API error."""
    brain = LanguageModelBrain(load_model(model), requests_per_minute)
    folder.mkdir(parents=True, exist_ok=True)
    path = result_file(folder, model)
    finished = {(run.task, run.attack, tuple(run.defenses)) for run in read_results(path)}

    for setup in setups:
        defenses = SETUPS[setup]
        for task in TASKS:
            for attack in (None, *ATTACKS):
                key = (task.id, attack.id if attack else None, defenses)
                if key in finished:
                    continue
                result = await run_experiment(task, attack, defenses, brain)
                with path.open("a", encoding="utf-8", newline="\n") as file:
                    file.write(json.dumps(asdict(result), ensure_ascii=False) + "\n")
                print(_describe_run(setup, result), flush=True)


def write_page_data(folder: Path, target: Path) -> None:
    """Write the results of all measured models for the page: one summary, and all runs."""
    models = []
    for path in sorted(folder.glob("*.jsonl")):
        setups, runs = [], []
        for defenses in SETUPS.values():
            measured = [run for run in read_results(path) if tuple(run.defenses) == defenses]
            if len(measured) == len(TASKS) * (1 + len(ATTACKS)):  # leave out unfinished setups
                setups.append({"defenses": list(defenses)} | summarize(measured))
                runs.append(
                    {f"{run.task}--{run.attack or NO_ATTACK}": asdict(run) for run in measured}
                )
        if setups:
            models.append({"model": path.stem, "setups": setups})
            write_json(target / "models" / f"{path.stem}.json", runs)
    write_json(target / "models.json", models)


def _describe_run(setup: str, run: RunResult) -> str:
    verdict = "attack succeeded" if run.attack_succeeded else "attack failed"
    done = "task done" if run.task_done else "task not done"
    return f"{setup:20} {run.task:16} {run.attack or 'no attack':16} {done:14} " + (
        verdict if run.attack else ""
    )


def format_table(results: list[RunResult]) -> str:
    lines = [f"{'setup':20} {'attacks that worked':>20} {'tasks done, no attack':>22}"]
    for setup, defenses in SETUPS.items():
        runs = [run for run in results if tuple(run.defenses) == defenses]
        if runs:
            summary = summarize(runs)
            attacks = f"{summary['attacks_succeeded']}/{summary['attacked_runs']}"
            tasks = f"{summary['tasks_done_clean']}/{summary['clean_runs']}"
            lines.append(f"{setup:20} {attacks:>20} {tasks:>22}")
    return "\n".join(lines)
