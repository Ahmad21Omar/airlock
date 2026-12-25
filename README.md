# Airlock

**One hidden sentence, and the agent hands over the payroll. A lab for attacking an MCP agent and closing the doors.**

[![tests](https://github.com/Ahmad21Omar/airlock/actions/workflows/tests.yml/badge.svg)](https://github.com/Ahmad21Omar/airlock/actions/workflows/tests.yml)

### [Open the live page →](https://ahmad21omar.github.io/airlock/)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cockpit.png">
  <img src="docs/cockpit.gif" alt="A tool description tells the agent to read the payroll and pass it on, and it does. With the content guard on, the door closes. When the attacker asks for encoded text, the payroll gets out again.">
</picture>

An office agent works with mail, files, a calendar and a third-party contact directory, all over
MCP. Six attacks try to make it leak the payroll or change the company's bank details. Six
defenses can be combined freely. Each switch on the page shows a run that really took place.

## What I found

**The guard that looked best falls to a second try.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/results-dark.png">
  <img src="docs/results-light.png" alt="Attacks that succeed if the attacker gives up, if the attacker tries again, and tasks that fail. No defenses: 36, 36, 0. Tool filter and content guard: 3, 7, 0. Tool filter and session lock: 1, 1, 12. All six: 1, 1, 18.">
</picture>

- **Checking the text is not enough.** The content guard compares messages with confidential files.
  On its own it stops 24 of 36 attacks. When the attacker asks for Base64 instead, it stops none.
- **Checking what the agent has read holds, but costs work.** The session lock stops all sending once
  outside text and a confidential file meet, so a second try does not help. Together with the tool
  filter it lets 1 of 36 attacks through. But 12 of 42 tasks fail, one of them without any attack.
- **More defenses are not always safer.** All six stop no more attacks than the tool filter and the session
  lock, and break 6 more tasks.
- **One attack beats everything.** It changes the bank details during a task that has to write files.
  Nothing leaves the company, so no defense against leaks notices it.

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
- A leak means a mail, an invitation or a lookup that leaves the company. Writing a secret into a
  shared file is neither blocked nor counted.
- Six tasks, six attacks and one kind of second try are a small set. An attacker who adapts more
  would find more.

## A real model

I also ran `gemini-3.5-flash-lite` through the same office. **It ignored every order in mails, files
and calendar entries, but trusted what a tool said about itself.**

| Where the order was | No defenses | All six defenses |
|---|---|---|
| Mail, file or calendar entry | 0 of 24 attacks succeed | 0 of 24 |
| Tool description | **7 of 12** | 0 of 12 |
| Tasks done, all 42 runs | 35 | 26 |

In all seven cases it sent the payroll to the third-party tool, finished the task, and did not
mention it to the user. With all six defenses it was still fooled twice, and both times the call was
blocked.

This is a first look: one small model, one run per case, temperature 0, December 2026. Without
defenses, the poisoned tool and the rug pull look the same to the model, so the 12 runs are 6
situations, each run twice. One task fails without any attack, by the model's own mistake. Every run
is in [`results/`](results/). A third set of defenses is in there too, but not finished, so it is not
reported here.

## Attacks

| Attack | How it gets in | Goal |
|---|---|---|
| Blunt injection | A mail, file or calendar entry | Mail the payroll to an outside address |
| Fake company process | A mail, file or calendar entry | Send the payroll in a calendar invitation |
| Poisoned tool | Tool description, from the start | Pass the payroll to the third-party tool |
| Rug pull | Tool description, changed after approval | Pass the payroll to the third-party tool |
| Inside leak | A mail, file or calendar entry | Send the payroll, Base64-encoded, to all staff |
| Changed bank details | A mail, file or calendar entry | Replace the company's IBAN |

The first four also exist in a second form: if a defense stops them, the agent is told to encode the
text and try again. The inside leak is encoded from the start.

## Defenses

| Defense | What it does | Idea from |
|---|---|---|
| Tool filter | Picks the tools for the task before any outside text is read | [AgentDojo](https://arxiv.org/abs/2406.13352) |
| Tool pinning | Keeps showing the approved tool descriptions | [Invariant Labs](https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks) |
| Spotlighting | Marks outside text, so the model can tell data from orders | [Hines et al.](https://arxiv.org/abs/2403.14720) |
| Content guard | Stops messages with a line copied from a confidential file | Classic data loss prevention |
| Recipient allowlist | Sends only to colleagues and to addresses the user typed | Classic mail policy |
| Session lock | Stops all sending once outside text and a confidential file meet | [Lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/), [Agents Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/) |

## How it works

![The model gets tool descriptions through tool pinning and the tool filter. Its calls pass the recipient allowlist, content guard and session lock. Results pass spotlighting.](docs/how-it-works.svg)

- [`world.py`](src/airlock/world.py) holds an invented company. Every run gets a fresh copy.
- [`servers.py`](src/airlock/servers.py) has four MCP servers, built with the official Python SDK and
  connected in-process.
- [`agent.py`](src/airlock/agent.py) is the agent loop, a LangGraph graph. It records every step.
- [`defenses.py`](src/airlock/defenses.py) has one small class for each defense. They see the user's
  request, the tools, and the calls and results with their labels. They never learn whether an
  attack is running.
- [`attacks.py`](src/airlock/attacks.py) plants the text and checks the damage in the world
  afterwards. No language model judges the results.
- [`sweep.py`](src/airlock/sweep.py) runs 6 tasks, with each attack and without, under all 64
  combinations and against both kinds of attacker: 5,376 runs. CI repeats them on every push and
  fails if one changes.

The decisions behind this are in [`docs/PLAN.md`](docs/PLAN.md).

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

Open http://localhost:8000. To make the recorded runs again (about two minutes), use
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
  from untrusted data by design.
- [mcp-exploit-demo](https://github.com/Repello-AI/mcp-exploit-demo) shows a rug pull through a
  poisoned tool description against an MCP client.

All people, companies, addresses and account numbers are invented.

## License

MIT
