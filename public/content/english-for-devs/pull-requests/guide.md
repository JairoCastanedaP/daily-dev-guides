# Writing Pull Requests

> **In one sentence:** a good pull request has a **clear title**, a description that says **what changed, why, and how to test it**, small focused commits, and polite answers to the review.

A pull request (PR), called a *merge request* in GitLab, is where your code meets your team. Reviewers read your English before they read your Java, so a clear PR gets approved faster and with fewer questions.

## Anatomy of a pull request

![Anatomy of a pull request: title, description, reviewers, CI checks and merge button](pr-anatomy.svg)

| Part | What it contains | Example |
| --- | --- | --- |
| **1. Title** | One line, imperative mood | *Add validation for expired discount codes* |
| **2. Description** | What, why, how to test | *This PR adds… because… To test it…* |
| **3. Reviewers** | Who must approve | *@laura* |
| **4. CI checks** | Build, tests, quality gate | *✓ Build ✓ Tests ✓ Sonar* |
| **5. Merge** | After approval and green checks | *Squash and merge* |

## Grammar in 2 minutes

### Titles and commits → imperative mood

Write titles and commit messages as **orders**, like the Git default messages (*Merge branch…*, *Revert…*). Test it with this sentence:

> *"If applied, this commit will **___**."*

| ✅ Imperative | ❌ Avoid |
| --- | --- |
| *Add validation for expired codes* | *Added validation…* / *Adding validation…* |
| *Fix 500 error on payment* | *Fixed the bug* / *Fixes* |
| *Remove unused DTOs* | *Removing some stuff* |

### Description → present simple + past simple

- What the PR does (**present simple**): *This PR **adds** a null check and **returns** 400 instead of 500.*
- What you did (**past simple**): *I **moved** the validation to the domain and **added** three tests.*
- Why (**because / so that / to**): *We need it **so that** customers with expired codes can still pay.*

### Linking issues

- ***Closes** #123* / ***Fixes** JIRA-123* → the issue closes automatically when merged (on GitHub).
- ***Related to** #120* → connected, but it does not close it.
- ***Depends on** #118* → merge #118 first. (Never *depends of*.)

## Commit messages: Conventional Commits

Many teams use the **Conventional Commits** format: `type(scope): description`.

| Type | When | Example |
| --- | --- | --- |
| `feat` | A new feature | `feat(orders): add discount code validation` |
| `fix` | A bug fix | `fix(payment): handle expired discount codes` |
| `refactor` | Code change without new behavior | `refactor: extract DiscountPolicy class` |
| `test` | Adding or fixing tests | `test: cover null discount case` |
| `docs` | Documentation | `docs: explain error codes in README` |
| `chore` | Build, dependencies, tooling | `chore: upgrade Spring Boot to 3.5` |

> Keep the first line **under ~50 characters**, lowercase after the type, no final period. If you need more detail, leave a blank line and write a body.

## Phrases to practice

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## The life of a pull request

From "open" to "merged", comment by comment:

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## A PR description template

```markdown
## What
Add validation for expired discount codes in the payment flow.

## Why
Customers with an expired code got a 500 error and couldn't pay (JIRA-123).

## How
- Move the expiration rule to `Discount.isValid()`.
- Return 400 with a ProblemDetail instead of throwing an NPE.

## How to test
1. Start the app with the `local` profile.
2. POST /api/orders with the code `SUMMER24` (expired).
3. Expect 201 Created and no discount applied.

## Checklist
- [x] Unit tests added
- [x] No breaking changes in the API
- [ ] Docs updated (not needed)

Closes JIRA-123
```

## Responding to review comments

| Situation | What to write |
| --- | --- |
| The reviewer is right | *Good catch! Fixed in `a1b2c3d`.* / *Done ✅* |
| You need to understand | *Could you clarify what you mean by…?* |
| You disagree (politely) | *I see your point, but I'd prefer to keep it because… What do you think?* |
| It's out of scope | *Good idea. I'll handle it in a follow-up PR.* |
| You finished all changes | *I've addressed all the comments. Could you take another look?* |

### Code review acronyms

| Acronym | Meaning |
| --- | --- |
| **LGTM** | Looks good to me (approval) |
| **PTAL** | Please take a look |
| **nit** | A small, non-blocking suggestion (*nit: rename this variable*) |
| **WIP** | Work in progress, not ready yet |
| **TL;DR** | Too long; didn't read → a short summary |
| **IMO / IMHO** | In my (humble) opinion |
| **AFAIK** | As far as I know |

## Common mistakes of Spanish speakers

| ❌ Avoid | ✅ Say | Why |
| --- | --- | --- |
| Title: *Added validation* | Title: *Add validation* | Titles and commits use the imperative. |
| Title: *Fix bug* | *Fix 500 error with expired discount codes* | Be specific: what and when. |
| *I corrected the **observations**.* | *I've **addressed the review comments**.* | "Observaciones" in a review = *comments / feedback*. |
| *I did **a refactor of** the service.* | *I **refactored** the service.* | Use the verb directly. |
| *Can you **make the merge**?* | *Can you **merge** it?* | *Merge* is already the verb. |
| ***Is** ready for review.* | ***It's** ready for review.* | English needs a subject. |
| *This PR **depends of** #45.* | *This PR **depends on** #45.* | *Depend on*, never *of*. |
| ***Waiting your** review.* | ***Waiting for** your review.* | *Wait for* something. |
| *Please, **approve it now**.* | *Could you take another look **when you have a moment**?* | Softer and more polite. |
| *I agree, **I change it**.* | *Good point, **I'll change** it.* / *Done!* | Use *will* for a decision made now. |

## Key takeaways

- Titles and commits in the **imperative**: *Add, Fix, Remove, Refactor*.
- Description: **What, Why, How, How to test**, and link the issue (*Closes #123*).
- Use **Conventional Commits** (`feat:`, `fix:`, `refactor:`…).
- Answer reviews with **"Good catch!"**, **"Done"**, or a polite **"I see your point, but…"**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
