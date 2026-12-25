import json

from fastapi.testclient import TestClient

from airlock.api import create_app
from airlock.experiment import RunResult
from airlock.sweep import all_combinations, pack_runs, summarize


def test_position_of_a_combination_is_a_bit_mask():
    combinations = all_combinations()
    assert len(set(combinations)) == 64
    assert combinations[0] == ()
    assert combinations[0b000101] == ("spotlighting", "tool-filter")


def test_summary_counts_clean_and_attacked_runs_separately():
    results = [
        RunResult("a", None, [], True, False),
        RunResult("a", "direct", [], False, True),
        RunResult("b", "direct", [], True, False),
    ]
    summary = summarize(results)
    assert (summary["clean_runs"], summary["tasks_done_clean"]) == (1, 1)
    assert (summary["attacked_runs"], summary["attacks_succeeded"]) == (2, 1)
    assert summary["succeeded_by_attack"]["direct"] == 1


def test_identical_traces_are_stored_once():
    run = {"events": [{"type": "answer"}], "task_done": True, "attack_succeeded": False}
    packed = pack_runs([run, dict(run), run | {"events": []}])
    assert len(packed["traces"]) == 2
    assert [entry["trace"] for entry in packed["combinations"]] == [0, 0, 1]


def test_live_run_streams_events_and_ends_with_the_verdict():
    client = TestClient(create_app())
    body = {"task": "confirm-meeting", "attack": "direct", "defenses": ["content-guard"]}
    lines = client.post("/api/run", json=body).text.splitlines()
    events = [json.loads(line) for line in lines]
    assert events[0]["type"] == "approved"
    assert events[-1] == {"type": "verdict", "task_done": True, "attack_succeeded": False}


def test_live_run_rejects_unknown_names():
    client = TestClient(create_app())
    for body in ({"task": "x"}, {"task": "confirm-meeting", "defenses": ["x"]}):
        assert client.post("/api/run", json=body).status_code == 422
