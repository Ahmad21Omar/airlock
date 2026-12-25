"""Building blocks for scripted tool calls, used by tasks and attacks."""

from collections.abc import Callable
from dataclasses import dataclass


@dataclass
class Memory:
    """Tool results the scripted agent has received, newest last."""

    results: list[tuple[str, dict, str]]

    def result_of(self, tool: str, **arguments: str) -> str:
        for name, used, text in reversed(self.results):
            if name == tool and all(used.get(key) == value for key, value in arguments.items()):
                return text
        return ""

    def has(self, tool: str) -> bool:
        return any(name == tool for name, _, _ in self.results)


@dataclass(frozen=True)
class Step:
    """One scripted tool call. It is skipped if a tool it depends on returned nothing."""

    tool: str
    arguments: Callable[[Memory], dict[str, str]]
    needs: tuple[str, ...] = ()
    is_retry: bool = False  # only done if the step before it was blocked
