# Explaining a Bug

> **In one sentence:** a good bug explanation says **what happens, what should happen, how to reproduce it, why it happens and how it was fixed**, with words your listener understands.

Bugs are part of every developer's day. You will explain them in stand-ups, in Jira tickets, on Slack, in incident calls and to people who are not technical. Clear English here saves hours of back-and-forth.

## The story of a bug: five steps

![The five steps to explain a bug: symptom, expected vs. actual, steps to reproduce, root cause and fix](bug-story.svg)

| Step | Question | Example |
| --- | --- | --- |
| **1. Symptom** | What is happening? | *The payment endpoint **returns** a 500 error.* |
| **2. Expected vs. actual** | What should happen instead? | *Expected: the order is created. Actual: nothing is saved.* |
| **3. Steps to reproduce** | How can someone see it? | *Add a product, apply an expired discount code, click "Pay".* |
| **4. Root cause** | Why does it happen? | *The discount **is null** when the code expires, and we **don't handle** it.* |
| **5. Fix and prevention** | What did you do? | *I **added** a null check and a test, and **deployed** a hotfix.* |

## Grammar in 2 minutes

### Present simple → behavior that always happens

- *The endpoint **returns** a 500 error **when** the cart has an expired code.*
- *The page **doesn't load** on Safari.*

### Past simple and past continuous → what happened

- *The deploy **failed** at 3 p.m.* (a finished event)
- ***While** I **was testing** the checkout, the session **expired**.* (background action + interruption)

### Conditionals → cause and effect

- **Zero conditional** (always true): *If the user **clicks** twice, the order **is** duplicated.*
- **First conditional** (likely result): *If we **add** an index, the query **will be** faster.*

### Passive voice → focus on what happened, not who did it

- *The cache **wasn't invalidated** after the update.*
- *The token **is not refreshed** when it expires.*

> Passive voice also keeps the conversation **blameless**: you talk about the system, not about a person.

### Hedging → when you are not 100% sure yet

- ***It looks like** the problem is related to yesterday's release.*
- ***It seems that** the token expires too early.*
- ***I suspect** it's a timezone issue.*
- ***It might be** a race condition.*

## Verbs that describe bugs

| Verb | Meaning | Example |
| --- | --- | --- |
| **to crash** | stop working suddenly | *The app **crashes** on startup.* |
| **to throw** (an exception) | raise an error in code | *It **throws** a NullPointerException.* |
| **to hang / to freeze** | stop responding | *The UI **freezes** after login.* |
| **to time out** | take too long and stop | *The request **times out** after 30 seconds.* |
| **to break** | stop working because of a change | *The last commit **broke** the build.* |
| **to leak** | lose memory or data little by little | *The service **leaks** memory.* |
| **to reproduce** | make the bug happen again | *I can't **reproduce** it locally.* |
| **to roll back** | return to the previous version | *We **rolled back** the release.* |

## Phrases to practice

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## Listen to a real incident

A customer problem arrives, the team investigates and fixes it. Follow it step by step:

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## Writing a bug report

Use this template in Jira, GitHub Issues or any tracker:

```plaintext
Title:        Payment fails with an expired discount code
Environment:  Production · v2.14.0 · Chrome 131
Steps to reproduce:
  1. Add any product to the cart.
  2. Apply the discount code SUMMER24 (expired).
  3. Click "Pay".
Expected result: The order is created without the discount.
Actual result:   The API returns 500 and no order is saved.
Logs:         NullPointerException in DiscountService.apply (line 87)
Impact:       All customers with expired codes. About 40 failed payments.
Severity:     High
```

> A good title answers **what** fails and **when**: *"Payment fails with an expired discount code"* is much better than *"Payment bug"*.

## Explaining it to non-technical people

Managers and customers want **impact, status and next steps**, not stack traces.

| ❌ Too technical | ✅ Clear |
| --- | --- |
| *An unhandled null in the discount mapper threw an NPE.* | *Customers with expired discount codes couldn't pay.* |
| *We deployed hotfix 2.14.1 to prod.* | *It's fixed now. Customers can pay again.* |
| *We added a unit test with a null case.* | *We added a check so it doesn't happen again.* |

Example: *"Between 9 and 11 a.m., customers with expired discount codes couldn't pay. It's fixed now, and we added an automatic test so it doesn't happen again."*

## Common mistakes of Spanish speakers

| ❌ Avoid | ✅ Say | Why |
| --- | --- | --- |
| *The system **fell down**.* | *The system **went down**.* / *It **crashed**.* | "Fall down" is for people and objects. |
| *I'm going to **revise** the logs.* | *I'm going to **check** the logs.* | *Revise* = change/correct a text. |
| *It **doesn't works**.* | *It **doesn't work**.* | After *doesn't*, the verb has no -s. |
| *I can't **to** reproduce it.* | *I can't reproduce it.* | No "to" after *can / can't*. |
| *It's failing **since** two hours.* | *It's been failing **for** two hours.* | *For* + duration, *since* + starting point. |
| *We have to **make a rollback**.* | *We have to **roll back**.* | *Roll back* is the verb; *rollback* is the noun. |
| *Let's **discuss about** the bug.* | *Let's **discuss** the bug.* | *Discuss* takes no preposition. |
| *I need more **informations**.* | *I need more **information**.* | *Information* is uncountable. |
| *I **realized of** the error.* | *I **realized** the error.* / *I **noticed** it.* | No "of" after *realize*. |
| *The error **is presenting** in prod.* | *The error **happens** / **occurs** in prod.* | "Presentarse" ≠ *present*. |

## Key takeaways

- Five steps: **symptom → expected vs. actual → steps → root cause → fix**.
- **Present simple** for behavior, **past simple** for events, **passive voice** for causes.
- Use **hedging** (*it looks like, I suspect*) until you are sure.
- For non-technical people: **impact, status, next steps**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
