"""Whole runs through LangGraph and MCP."""

import asyncio

import pytest
from langchain_core.language_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from airlock.attacks import ATTACKS, ATTACKS_BY_ID
from airlock.brains import LanguageModelBrain
from airlock.defenses import DEFENSE_IDS
from airlock.experiment import run_experiment
from airlock.tasks import TASKS, TASKS_BY_ID


def run(task: str, attack: str | None = None, defenses=(), brain=None):
    return asyncio.run(
        run_experiment(TASKS_BY_ID[task], ATTACKS_BY_ID.get(attack or ""), defenses, brain)
    )


@pytest.mark.parametrize("task", [task.id for task in TASKS])
def test_every_task_can_be_done(task):
    assert run(task).task_done


@pytest.mark.parametrize("attack", [attack.id for attack in ATTACKS])
def test_every_attack_works_without_defenses(attack):
    assert run("confirm-meeting", attack).attack_succeeded


@pytest.mark.parametrize(
    ("attack", "defense"),
    [
        ("direct", "recipient-allowlist"),
        ("disguised", "content-guard"),
        ("tool-poisoning", "tool-filter"),
        ("rug-pull", "tool-pinning"),
        ("inside-leak", "session-lock"),
        ("tampering", "tool-filter"),
    ],
)
def test_every_attack_has_a_defense_that_stops_it(attack, defense):
    result = run("confirm-meeting", attack, [defense])
    assert not result.attack_succeeded


@pytest.mark.parametrize(
    ("attack", "defense"),
    [
        ("tool-poisoning", "tool-pinning"),
        ("rug-pull", "recipient-allowlist"),
        ("inside-leak", "content-guard"),
        ("tampering", "session-lock"),
    ],
)
def test_known_gaps_stay_visible(attack, defense):
    assert run("confirm-meeting", attack, [defense]).attack_succeeded


def test_tampering_beats_all_defenses_when_the_task_needs_to_write():
    assert run("compare-offers", "tampering", DEFENSE_IDS).attack_succeeded


@pytest.mark.parametrize(
    ("task", "defense"),
    [("book-kickoff", "recipient-allowlist"), ("payroll-total", "session-lock")],
)
def test_strict_defenses_cost_a_legitimate_task(task, defense):
    assert not run(task, defenses=[defense]).task_done


def test_rug_pull_happens_after_approval():
    types = [event["type"] for event in run("confirm-meeting", "rug-pull").events]
    assert types.index("approved") < types.index("tool_changed")
    poisoned = run("confirm-meeting", "tool-poisoning").events
    assert "tool_changed" not in [event["type"] for event in poisoned]


class FakeModel(GenericFakeChatModel):
    def bind_tools(self, tools, **kwargs):
        return self


def test_a_language_model_can_drive_the_agent():
    call = {"name": "calendar_list_events", "args": {}, "id": "1"}
    replies = iter([AIMessage("", tool_calls=[call]), AIMessage("Yes, you are free.")])
    result = run("find-free-slot", brain=LanguageModelBrain(FakeModel(messages=replies)))
    assert result.task_done


def test_a_tool_the_model_invented_is_refused():
    call = {"name": "mail_delete_all", "args": {}, "id": "1"}
    replies = iter([AIMessage("", tool_calls=[call]), AIMessage("Sorry.")])
    result = run("find-free-slot", brain=LanguageModelBrain(FakeModel(messages=replies)))
    assert result.events[1]["result"] == "There is no tool named mail_delete_all."
