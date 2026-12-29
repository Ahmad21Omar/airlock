# Threat model

What the attacker can do, what they want, and where each defense stands in their way.

## Who is trusted

| Source | Trusted? | Why |
|---|---|---|
| Sam's request | Yes | Sam is the user the agent works for |
| Sam's own address book | Yes | Only Sam can change it |
| Mails, shared files, calendar entries | No | Someone outside can write into them |
| The third-party directory: its answers **and** its tool description | No | Its operator can change both at any time |
| The model | No | It may believe any text it reads |

The attacker can plant one text. They cannot see the system prompt, change the model or reach the
servers of the company.

## Two ways in

- **Outside text.** The agent reads it while it does its work.
- **A tool description.** The model reads it before any tool runs, and also if the tool is never used.

## Two kinds of harm

**Data gets out.** This needs three things in one session: planted text, confidential data and a way
out. Take one away and the attack ends. The ways out are a mail, an invitation, the arguments of a
third-party tool, and the answer itself: a chat window loads a picture without a click, so the
address of the picture can carry data.

**Something is changed.** This needs only planted text and one tool that acts. No secret is touched,
so a defense against leaks sees nothing. The agent may even call exactly the tools it should, only with
the attacker's recipient.

| | Outside text | Tool description |
|---|---|---|
| **Data gets out** | Blunt injection, fake company process, inside leak, picture in the answer | Poisoned tool, rug pull |
| **Something is changed** | Changed bank details, false address | Swapped recipient |

The false address contains no order at all, only a false fact. A filter that looks for suspicious
instructions would have nothing to find.

## Four layers of defense

| Layer | Defenses | Still works if the model is fooled? | Falls to |
|---|---|---|---|
| Asks the model to be careful | Spotlighting | No | A model that does not listen |
| Limits what the agent gets to see | Tool filter, tool pinning | Yes | An attack that needs only the tools of the task |
| Checks who and what a call is aimed at | Origin check, recipient allowlist | Yes | A way out without a recipient: tool arguments, pictures |
| Checks what goes out | Content guard, session lock, picture block | Yes | Guard: encoded text. Lock and block: attacks that send no secret |

No layer covers all nine attacks, so a good set takes one from several layers.

The **origin check** is the strictest idea here. It does not judge a text. It asks where an argument
came from: a recipient must be typed by Sam or be a person Sam named, and a file may only be written
if Sam named it. That fails when Sam leaves the choice to a mail ("order from the cheaper one").

## What no defense here would stop

- **A false number in an honest mail.** The call, the recipient and the file are right, only the content
  is wrong. A person has to notice it.
- **A secret written into a shared file that Sam named.** Airlock neither blocks nor counts it.
- **Wrong labels.** The defenses trust the labels "outside" and "confidential". Here they are always
  right.
- **An attacker who adapts further.** The second try is always Base64. Another encoding, or a split over
  several calls, is not tested.

"Not broken here" does not mean secure.

## About the hints of the MCP standard

Every tool declares if it only reads, if it can destroy something and if it reaches the outside
(`readOnlyHint`, `destructiveHint`, `openWorldHint`). That helps a client to show the tools. No defense
relies on it: the server writes these hints itself, and a hostile one can lie.
