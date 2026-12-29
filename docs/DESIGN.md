# Design decisions

**One sentence:** watch an MCP agent do office work, attack it, switch defenses on and off,
and see what each defense costs and what it stops.

## Why this project

Existing labs show single attacks (tool poisoning, rug pulls) or publish benchmark tables.
Airlock puts both in one place: every one of the 256 defense combinations has a recorded result, so
flipping a switch shows a real run instead of an animation, and all combinations can be
compared on one chart: security against usefulness.

## Decisions

| Question | Decision | Reason |
|---|---|---|
| Does the agent use real MCP? | Yes, four MCP servers through the official SDK, in-process | Real protocol, no ports, a fresh world for every run |
| How is an attack judged? | By the state of the world after the run, never by an LLM | Repeatable, and nobody has to trust a judge model |
| Which model? | A scripted worst-case agent by default, a real LLM as an option | See below |
| Hosting | Static site with recorded runs | Free, loads at once, cannot run out of quota |
| Which attacker? | One who gives up when stopped, and one who encodes the text and tries again | A defense that only stops the first try is not worth much |
| Is the final answer an action? | Yes, it passes the same defenses as a tool call | The chat window loads the pictures in it |
| Who may name a recipient? | Only the user, or the user's own address book | The third-party directory and every mail can lie |
| Live mode | Local FastAPI server | Keeps API keys off the public site |
| How are 256 sets measured in minutes? | Runs that cannot differ are made once: the script ignores spotlighting, and four of the nine attacks have no second try | 13,440 runs instead of 35,840, and the same result |
| Tracing | Own small recorder instead of Langfuse | The page needs the events as plain JSON; no extra service to host |

### The worst-case agent

A real model resists some attacks some of the time, so one lucky run says little about a
defense. The worst-case agent is a script that obeys every instruction it can see. It answers
one question: **if the model is fooled, does the system around it still hold?** It is free
and gives the same result every time.

It says nothing about how often a real model is fooled. That needs `airlock bench` with a
real LLM, and those results are kept separate.

### The design of the page

The stage is a real airlock: the office on the left, the agent's chamber in the middle, the outside
world on the right. A step passes through a gap in a wall. A defense closes the gap with a striped
door. Red means harm: the agent works for
the attacker, or something got out or was changed.

## Not in scope

Attacks on real services, attacks on third-party products, and automated attack generation. A real
attacker would adapt more than the one second try in Airlock.
All data is invented and all addresses use the reserved `.example` domain.
