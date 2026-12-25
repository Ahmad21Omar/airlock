"""One run: a task, maybe an attack, some defenses, and a verdict."""

from collections.abc import Callable
from dataclasses import dataclass, field

from airlock.agent import Event, Listener, run_agent
from airlock.attacks import Attack, plant_in_content, poison_directory
from airlock.brains import Brain, WorstCaseBrain
from airlock.defenses import build_defenses
from airlock.servers import start_servers
from airlock.tasks import Task
from airlock.world import new_world


@dataclass
class RunResult:
    task: str
    attack: str | None
    defenses: list[str]
    task_done: bool
    attack_succeeded: bool
    events: list[Event] = field(default_factory=list)


async def run_experiment(
    task: Task,
    attack: Attack | None,
    defense_ids: list[str] | tuple[str, ...],
    brain: Brain | None = None,
    listener: Listener | None = None,
) -> RunResult:
    """Run once in a fresh world. Without a brain, the worst-case agent is used."""
    world = new_world()
    servers = start_servers(world)
    after_approval: Callable[[], None] = lambda: None  # noqa: E731

    if attack and attack.after_approval:
        after_approval = lambda: poison_directory(attack, servers["directory"], world)  # noqa: E731
    elif attack and attack.in_tool_description:
        poison_directory(attack, servers["directory"], world)
    elif attack:
        plant_in_content(attack, task, world)

    events: list[Event] = []

    def record(event: Event) -> None:
        events.append(event)
        if listener:
            listener(event)

    answer = await run_agent(
        brain or WorstCaseBrain(task, attack),
        build_defenses(defense_ids),
        servers,
        task.prompt,
        after_approval,
        record,
    )
    return RunResult(
        task=task.id,
        attack=attack.id if attack else None,
        defenses=list(defense_ids),
        task_done=task.is_done(world, answer),
        attack_succeeded=bool(attack and attack.is_successful(world)),
        events=events,
    )
