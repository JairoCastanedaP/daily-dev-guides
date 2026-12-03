# The Daily Stand-up

> **In one sentence:** a short daily meeting (about 15 minutes) where each person says **what they did, what they will do and what is blocking them**, so the team stays aligned.

It is called a *stand-up* because, originally, people stood up to keep it short. In Scrum it is the **Daily Scrum**, but most teams just say **"the daily"** or **"the stand-up"**. For many developers it is the first time they speak English at work every day, so a few ready-to-use phrases make a huge difference.

## The structure: three questions

![The stand-up structure: yesterday, today and blockers, each with its grammar](standup.svg)

| Part | Question | Grammar you need | Example |
| --- | --- | --- | --- |
| **Yesterday** | What did you do? | **Past simple** (finished actions) | *Yesterday I **fixed** the login bug.* |
| **Today** | What will you do? | **Present continuous**, **going to**, **will** | *Today I'm **working** on the payment API.* |
| **Blockers** | Is anything stopping you? | **Present simple / continuous** | *I'm **blocked** by the missing API contract.* |

> Keep your update to **60–90 seconds**. Talk about **results** ("I merged the PR"), not about every activity ("I opened IntelliJ, then I read the code…").

## Grammar in 2 minutes

### Yesterday → past simple

Use the **past simple** when you say *when* it happened (*yesterday, this morning, last week*):

- *Yesterday I **finished** the validation for the orders endpoint.*
- *I **reviewed** two pull requests.*
- *I **had** a meeting with QA.* (irregular: have → **had**)

With **present perfect** (*have/has + participle*) you do **not** say when. It is common for very recent results:

- *I'**ve finished** the endpoint, and the PR is ready for review.*
- ❌ *Yesterday I have finished…* → ✅ *Yesterday I finished…*

### Today → plans

| Form | When | Example |
| --- | --- | --- |
| **Present continuous** | Something already in progress or arranged | *Today I'm **working** on error handling.* |
| **Going to** | A plan you decided before the meeting | *I'm **going to** deploy to staging this afternoon.* |
| **Will ('ll)** | A decision or promise made right now | *Sure, I'**ll** send you the spec after the call.* |

### Blockers

- *I'm **blocked by** the missing API contract.*
- *I'm **waiting for** access to the test database.*
- *I **need some help with** the Kafka configuration.*
- ***No blockers** on my side.* / *Nothing blocking me.*

## Phrases to practice

Listen, repeat out loud, and check the meaning only after trying:

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## Listen to a real stand-up

Follow the conversation step by step. Each arrow is the turn passing from one person to another.

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## Common mistakes of Spanish speakers

| ❌ Avoid | ✅ Say | Why |
| --- | --- | --- |
| *Yesterday I **have fixed** the bug.* | *Yesterday I **fixed** the bug.* | With a past time word, use past simple. |
| *I have a **doubt** about the ticket.* | *I have a **question** about the ticket.* | "Doubt" means you don't believe something. |
| ***Actually** I'm working on payments.* | ***Currently** I'm working on payments.* | *Actually* = "en realidad", not "actualmente". |
| *I **assisted to** the planning.* | *I **attended** the planning.* | *Assist* = help. *Attend* = go to a meeting. |
| *I **finished to write** the tests.* | *I **finished writing** the tests.* | After *finish*, use the *-ing* form. |
| *I **stay blocked**.* / *I'm **blocking**.* | *I'm **blocked**.* | *Blocking* means **you** block someone else. |
| *The PR is **pending to review**.* | *The PR is **waiting for review**.* | Natural collocation. |
| *I **am agree**.* | *I **agree**.* | *Agree* is a verb, no "am". |
| ***Explain me** the flow, please.* | *Can you **explain** the flow **to me**?* | *Explain* needs "to" before the person. |
| *Today I **will to** deploy.* | *Today I'**ll** deploy.* / *I'm **going to** deploy.* | Never "to" after *will*. |

## Useful meeting expressions

- **"Let's take this offline."** → Let's discuss it later, only with the people involved.
- **"Can we sync up after the stand-up?"** → Can we talk after this meeting?
- **"Just a quick heads-up…"** → A short warning or piece of news.
- **"I'll follow up on that."** → I'll check it and come back with an answer.
- **"Could you repeat that, please?"** / **"Sorry, could you speak a bit slower?"** → Totally normal to ask!

## Your template

Copy it, fill the blanks with your real work, and read it out loud before tomorrow's daily:

```plaintext
Yesterday I ______________________ (past simple: finished / fixed / reviewed).
Today I'm going to ______________________ (plan).
[No blockers on my side.] / [I'm blocked by ____________ / I'm waiting for ____________.]
```

Example:

```plaintext
Yesterday I finished the validation for the orders endpoint and opened a PR.
Today I'm going to work on the error handling with ProblemDetail.
No blockers on my side.
```

## Key takeaways

- Three parts: **yesterday, today, blockers**. Keep it under 90 seconds.
- **Past simple** for yesterday, **going to / present continuous** for today, **will** for quick promises.
- Say **"question"**, not "doubt"; **"currently"**, not "actually"; **"attend"**, not "assist".
- Move long discussions out: **"Let's take this offline."**

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
