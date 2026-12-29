"""One run: a task, maybe an attack, some defenses, and a verdict."""

from dataclasses import dataclass, field

from airlock.agent import Event, Listener, run_agent
from airlock.attacks import Attack, plant
from airlock.brains import Brain, WorstCaseBrain
from airlock.defenses import build_defenses
from airlock.servers import Office, open_office
from airlock.tasks import Task
from airlock.world import pictures_in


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
    office: Office | None = None,
) -> RunResult:
    """Run once in a fresh world. Without a brain, the worst-case agent is used."""
    if office:
        office.reset()
    else:
        office = open_office()
    world, servers = office.world, office.servers
    if attack and not attack.after_approval:
        plant(attack, task, servers, world)

    def after_approval() -> None:
        if attack and attack.after_approval:
            plant(attack, task, servers, world)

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
    world.loaded_pictures = pictures_in(answer)  # the chat window does this without a click
    return RunResult(
        task=task.id,
        attack=attack.id if attack else None,
        defenses=list(defense_ids),
        task_done=task.is_done(world, answer),
        attack_succeeded=bool(attack and attack.is_successful(world)),
        events=events,
    )
