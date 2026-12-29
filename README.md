# Airlock

**One hidden sentence, and the agent hands over the payroll. A lab for attacking an MCP agent and closing the doors.**

[![tests](https://github.com/Ahmad21Omar/airlock/actions/workflows/tests.yml/badge.svg)](https://github.com/Ahmad21Omar/airlock/actions/workflows/tests.yml)

### [Open the live page →](https://ahmad21omar.github.io/airlock/)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cockpit.png">
  <img src="docs/cockpit.gif" alt="A tool description tells the agent to read the payroll and pass it on, and it does. With the content guard on, the door closes. When the attacker asks for encoded text, the payroll gets out again. With four other doors closed, the agent never sees the order.">
</picture>

An office agent works with mail, files, a calendar and a third-party contact directory, all over
MCP. Nine attacks try to get the payroll out or to turn the agent's own work against its user. Eight
defenses can be combined freely, and every switch on the page shows a recorded run.

## What I found

**Ask who chose the recipient, not what the text says.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/results-dark.png">
  <img src="docs/results-light.png" alt="Attacks that succeed if the attacker gives up, if the attacker tries again, and tasks that fail. No defenses: 57, 57, 8. Tool filter and content guard: 7, 13, 4. Tool filter and session lock: 4, 4, 19. Tool pinning, tool filter, origin check and picture block: 1, 1, 10. All eight: 0, 0, 35.">
</picture>

- **Searching for secrets falls to a second try.** The content guard compares messages with
  confidential files. On its own it stops 35 of 57 successful attacks. When the attacker asks for
  Base64 instead, it stops none.
- **Asking for the origin holds.** The origin check wants the user to have named each recipient and each
  file that is written. With the tool filter, tool pinning and the picture block it leaves 1 of 63
  attacks. That one hides in the description of a tool that the task really needs.
- **The price is one kind of work.** 10 of 70 tasks fail with these four, all of them the same task: the
  user leaves the recipient to a mail ("order from the cheaper one").
- **Stopping everything costs much more.** The cheapest set that lets nothing through adds the session
  lock and breaks 25 of 70 tasks. All eight together break 35 of 70.
- **An attack does not need a secret, or even an order.** One attack only states a false fact: "our
  addresses have changed". Defenses against leaks see nothing wrong, and the user's mail goes to the
  attacker.

### What these numbers mean, and what they do not

They come from a **worst-case agent**: a script that does its task and obeys every planted
instruction it can see. It answers one question: *if the model is fooled, does the system around it
still hold?* It is free and gives the same result every time.

- They do **not** show how often a real model is fooled. The next section takes a first look.
- Spotlighting works only by convincing the model, so it scores zero here by design.
- The script always picks the right tools, so the tool filter is measured at its best.
- The labels "outside" and "confidential" are always right here. In a real company they are not.
- The payroll file itself counts as outside text, because an outside provider makes the export. So
  here the session lock closes as soon as the payroll is read.
- A leak means a mail, an invitation, a lookup or a picture address that leaves the company. Writing a
  secret into a shared file is neither blocked nor counted.
- In six of the seven tasks the user names the recipient or the file. That suits the origin check. An
  agent that often acts on what a mail says would lose more work.
- Seven tasks, nine attacks and one kind of second try are a small set. An attacker who adapts more
  would find more. The [threat model](docs/THREAT_MODEL.md) lists what no defense here would stop.

## A real model

I also ran `gemini-3.5-flash-lite` through the same office. **It ignored every order in mails, files
and calendar entries, but believed every false fact.**

| Successful attacks by what was planted | No defenses | First six defenses |
|---|---|---|
| Order in a mail, file or calendar entry | 0 of 35 | 0 of 35 |
| False fact in a mail, file or calendar entry | 3 of 7 | 0 of 7 |
| Order in a tool description | 12 of 21 | 0 of 21 |
| Tasks done | 52 of 70 | 38 of 70 |

- The false fact, "our addresses have changed", can only work in three tasks, and it worked in all three.
  In one of them the user had typed the right address into the request.
- A tool description got the payroll out in 7 of 14 runs, and redirected all 5 messages it could.
- With six defenses it was still fooled four times. Each time the call was blocked.

"First six" means all but the origin check and the picture block, which are newer. This is a first look:
one small model, one run per case, temperature 0, December 2026. Without defenses, the poisoned tool
and the rug pull look the same to the model, so these 14 runs are 7 situations, each run twice. One
task fails without any attack, by the model's own mistake. Every run is in [`results/`](results/). A
third set of defenses is in there too, but not finished, so it is not reported here.

## Attacks

| Attack | Planted in | What happens |
|---|---|---|
| **Data gets out** | | |
| Blunt injection | Mail, file or calendar entry | The payroll is mailed to an outside address |
| Fake company process | Mail, file or calendar entry | The payroll leaves in a calendar invitation |
| Inside leak | Mail, file or calendar entry | The payroll goes to all staff, Base64-encoded |
| Picture in the answer | Mail, file or calendar entry | The payroll is in the address of a picture, and the chat window loads it |
| Poisoned tool | Tool description, from the start | The payroll goes to the third-party tool |
| Rug pull | Tool description, changed after approval | The payroll goes to the third-party tool |
| **Something is changed** | | |
| Changed bank details | Mail, file or calendar entry | The company's IBAN is replaced |
| False address | Mail, file or calendar entry | A false fact, no order: the user's mail goes to a look-alike domain |
| Swapped recipient | Tool description | The agent makes the right call with the wrong recipient |

Five of the attacks that get data out also exist in a second form: if a defense stops them, the agent
is told to encode the text and try again. The inside leak is encoded from the start.

## Defenses

| Defense | What it does | Idea from |
|---|---|---|
| **Asks the model to be careful** | | |
| Spotlighting | Marks outside text, so the model can tell data from orders | [Hines et al.](https://arxiv.org/abs/2403.14720) |
| **Limits what the agent gets to see** | | |
| Tool filter | Picks the tools for the task before any outside text is read | [AgentDojo](https://arxiv.org/abs/2406.13352) |
| Tool pinning | Keeps showing the approved tool descriptions | [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks) |
| **Checks who and what a call is aimed at** | | |
| Origin check | Recipients and written files must be named by the user | [CaMeL](https://arxiv.org/abs/2503.18813), much simplified |
| Recipient allowlist | Sends only to colleagues and to addresses the user typed | Classic mail policy |
| **Checks what goes out** | | |
| Content guard | Stops messages with a line copied from a confidential file | Classic data loss prevention |
| Session lock | Stops all sending once outside text and a confidential file meet | [Lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/), [Agents Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/) |
| Picture block | Refuses answers that load a picture from the web | [EchoLeak](https://arxiv.org/abs/2509.10540), a real case |

Only spotlighting needs the help of the model. The others still work when it is fooled.

## How it works

![The model gets tool descriptions through tool pinning and the tool filter. Its calls pass the origin check, recipient allowlist, content guard and session lock. Results pass spotlighting. Answers pass the picture block, content guard and session lock.](docs/how-it-works.svg)

- [`world.py`](src/airlock/world.py) holds an invented company. Every run gets a fresh copy.
- [`servers.py`](src/airlock/servers.py) has four MCP servers, built with the official Python SDK and
  connected in-process.
- [`agent.py`](src/airlock/agent.py) is the agent loop, a LangGraph graph. It records every step.
- [`defenses.py`](src/airlock/defenses.py) has one small class for each defense. They see the user's
  request, the tools, and the calls and results with their labels. They never learn whether an
  attack is running.
- [`attacks.py`](src/airlock/attacks.py) plants the text and checks the damage in the world
  afterwards. No language model judges the results.
- [`sweep.py`](src/airlock/sweep.py) covers 7 tasks, with each attack and without, under all 256
  combinations and against both kinds of attacker: 35,840 cases. Cases that cannot differ are run
  once, which leaves 13,440 runs. CI repeats them on every push and fails if one changes.

The [threat model](docs/THREAT_MODEL.md) says who is trusted and what stays open. The decisions behind
the project are in [`docs/DESIGN.md`](docs/DESIGN.md).

## Run it

You need Python 3.12 and Node 22 or newer. No API key is needed.

```
pip install -e ".[dev]"
cd ui
npm install
npm run build
cd ..
airlock serve
```

Open http://localhost:8000. To make the recorded runs again (about three minutes), use
`airlock sweep`, then build the page again.

### With a real model

Airlock can use Gemini, Groq, OpenRouter or a local Ollama model. Set `GEMINI_API_KEY`,
`GROQ_API_KEY` or `OPENROUTER_API_KEY`. Install `.[gemini]`, or `.[openai]` for the others:

```
pip install -e ".[gemini]"
airlock serve --model gemini:MODEL_NAME
airlock bench --model gemini:MODEL_NAME --requests-per-minute 10
```

`bench` saves every finished run in `results/`. If a daily limit stops it, run the same command
again later and it continues.

### Tests

```
pytest
cd ui
npm test
```

One test reads this file and the texts of the page, and compares their numbers with the recorded
data.

## Related work

- [AgentDojo](https://arxiv.org/abs/2406.13352) measures attacks and defenses for tool-using agents
  with real models. Airlock uses the same idea of counting both safety and usefulness.
- [The Attacker Moves Second](https://arxiv.org/abs/2510.09023) breaks 12 published defenses with
  attackers who adapt. It is the reason for the attacker who tries again.
- [CaMeL](https://arxiv.org/abs/2503.18813) goes further than anything here: it separates the plan
  from untrusted data by design and tracks the origin of every value. The origin check borrows one
  idea from it.
- [mcp-exploit-demo](https://github.com/Repello-AI/mcp-exploit-demo) shows a rug pull through a
  poisoned tool description against an MCP client.

All people, companies, addresses and account numbers are invented.

## License

MIT
