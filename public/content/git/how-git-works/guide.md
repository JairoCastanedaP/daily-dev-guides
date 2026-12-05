# How Git Works

> **In one sentence:** Git is a **distributed version control system**: every copy of a project is a full **repository** with its whole history, made of **commits** (snapshots linked to their parent), and **branches** are just movable labels that point to commits.

## 1. Why version control?

Without it, versions look like `project_final_v3_REAL.zip`, nobody knows who changed what, and two people editing the same file overwrite each other. With Git:

- Every change is saved as a **commit** with an author, a date and a **message that explains why**.
- You can **compare** any two versions, **go back** to any point, and work on several ideas in **parallel** (branches).
- Everyone has the **full history** locally: you can commit offline, and there's no single point of failure.

## 2. First steps

```bash
git config --global user.name "Ana Ruiz"            # who you are (once per machine)
git config --global user.email "ana@example.com"
git config --global init.defaultBranch main

git init                  # turn the current folder into a repository (creates .git)
git clone <url>           # or download an existing one with all its history
```

> The whole history lives in the hidden **`.git`** folder. Delete it and the folder is just files again.

## 3. The three areas

![The working directory with index.html and app.js, git add moves index.html to the staging area, git commit saves a snapshot a1b2 in the repository; git restore --staged moves it back](three-areas.svg)

| Area | What it is | Commands |
| --- | --- | --- |
| **Working directory** | The files you see and edit | (your editor) |
| **Staging area** (index) | What will go into the **next** commit | `git add`, `git restore --staged` |
| **Repository** (`.git`) | The saved history of commits | `git commit`, `git log` |

The staging area is what lets you make **focused commits**: you changed 5 files, but this commit is only about the login page, so you `git add` just those files.

## 4. Commits are snapshots

![Three commits a1b2, c3d4 and e5f6, each with author, parent, message and a tree of all files; main and HEAD point to e5f6](history.svg)

- A commit is a **complete snapshot** of the project (unchanged files are reused, not copied).
- Each commit points to its **parent**: that chain *is* the history.
- Its id is a **SHA hash** of its content and metadata: `e5f6a7b…`. Change anything and the id changes, so history can't be modified silently.

See what Git does under the hood:

```widget
{ "type": "flow", "src": "commit-flow.json" }
```

## 5. Branches and HEAD

| Name | What it is |
| --- | --- |
| **Branch** (`main`, `feature/login`) | A movable label pointing to a commit. It moves forward when you commit on it |
| **HEAD** | "You are here": usually points to the current branch |
| **Detached HEAD** | HEAD points directly to a commit (e.g. after `git switch --detach a1b2`); new commits there belong to no branch |

Creating a branch doesn't copy any files: it just writes a new label. That's why it's instant, even in huge projects.

## 6. Git vs. GitHub

| Git | GitHub / GitLab / Bitbucket |
| --- | --- |
| The **tool** on your machine | A **service** that hosts repositories online |
| Commits, branches, history | Pull requests, code review, issues, CI, permissions |
| Works offline | Where the team shares its work (`git push` / `git pull`) |

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Thinking `git commit` uploads your work | It's local; `git push` shares it |
| One giant commit at the end of the day | Small commits, each with one purpose |
| Messages like "changes", "fix", "asdf" | Explain *why*: "Fix login button color on mobile" |
| Committing secrets (`.env`, keys) | Add them to `.gitignore` before the first commit |
| Copying the project folder "just in case" | Commit, or create a branch |
| Deleting `.git` to "start over" | You lose the whole history |

## Key takeaways

- Git = **distributed** version control: every clone has the full history in `.git`.
- **Working directory → `git add` → staging area → `git commit` → repository**.
- A commit = a **snapshot** + metadata + a pointer to its **parent**, identified by a hash.
- A **branch** is a movable label; **HEAD** says where you are.
- **Git** is the tool; **GitHub** is a place to share and review.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
