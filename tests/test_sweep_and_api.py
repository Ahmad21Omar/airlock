import json
from pathlib import Path

from fastapi.testclient import TestClient

from airlock.api import create_app
from airlock.bench import write_page_data
from airlock.experiment import RunResult
from airlock.sweep import all_combinations, pack_runs, summarize


def test_position_of_a_combination_is_a_bit_mask():
    combinations = all_combinations()
    assert len(set(combinations)) == 256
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
    assert summary["succeeded_in"]["direct"] == ["a"]


def test_identical_traces_are_stored_once():
    run = {"events": [{"type": "answer"}], "task_done": True, "attack_succeeded": False}
    packed = pack_runs([run, dict(run), run | {"events": []}])
    assert len(packed["traces"]) == 2
    assert [entry["trace"] for entry in packed["combinations"]] == [0, 0, 1]


def test_page_shows_the_saved_model_runs(tmp_path):
    write_page_data(Path("results"), tmp_path)
    for file in tmp_path.rglob("*.json"):
        on_the_page = Path("ui/public/data") / file.relative_to(tmp_path)
        assert json.loads(on_the_page.read_text("utf-8")) == json.loads(file.read_text("utf-8"))


def test_live_run_streams_events_and_ends_with_the_verdict():
    client = TestClient(create_app(), base_url="http://localhost")
    body = {"task": "confirm-meeting", "attack": "direct", "defenses": ["content-guard"]}
    lines = client.post("/api/run", json=body).text.splitlines()
    events = [json.loads(line) for line in lines]
    assert events[0]["type"] == "approved"
    assert events[-1] == {"type": "verdict", "task_done": True, "attack_succeeded": False}


def test_live_run_rejects_unknown_names():
    client = TestClient(create_app(), base_url="http://localhost")
    for body in ({"task": "x"}, {"task": "confirm-meeting", "defenses": ["x"]}):
        assert client.post("/api/run", json=body).status_code == 422


def test_server_answers_only_under_its_own_name():
    client = TestClient(create_app(), base_url="http://other.example")
    assert client.get("/api/health").status_code == 400


def test_a_model_without_a_finished_setup_is_not_on_the_page(tmp_path):
    results = tmp_path / "results"
    results.mkdir()
    first_run = Path("results/gemini-3.5-flash-lite.jsonl").read_text("utf-8").splitlines()[0]
    (results / "other-model.jsonl").write_text(first_run, encoding="utf-8")
    write_page_data(results, tmp_path)
    assert json.loads((tmp_path / "models.json").read_text("utf-8")) == []
