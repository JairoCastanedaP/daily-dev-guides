# Everyday Git

> **In one sentence:** your daily loop is **edit → `git status` → `git diff` → `git add` → `git commit`**, with small commits that do **one thing** and messages that explain **why**; `.gitignore` keeps junk and secrets out, and `git log` / `git show` let you read the history.

## 1. Where am I? `git status`

![A file goes from Untracked to Staged with git add, to Unmodified with git commit, to Modified when edited, and back to Staged with git add; git restore discards changes](lifecycle.svg)

```bash
git status            # full explanation (great while learning)
git status -s         # short:  ?? new.txt   M  staged.js   M modified.css
```

| `git status -s` | Meaning |
| --- | --- |
| `??` | Untracked (new file) |
| `A ` | New file, staged |
| `M ` (left column) | Modified and **staged** |
| ` M` (right column) | Modified, **not staged** |
| `MM` | Staged, then modified again |
| `D ` | Deleted |

## 2. What did I change? `git diff`

![Three columns: working directory, staging area and HEAD; git diff compares the first two, git diff --staged the last two, git diff HEAD the first and the last](diffs.svg)

```bash
git diff                     # working directory vs. staging area
git diff --staged            # staging area vs. last commit (what you're about to commit)
git diff HEAD                # everything since the last commit
git diff main..feature       # between two branches
```

## 3. Choosing what to commit: `git add`

```bash
git add login.html           # one file
git add src/                 # a folder
git add .                    # everything in the current folder (check status first!)
git add -p                   # interactively, piece by piece (hunks): y = yes, n = no, s = split
git restore --staged app.js  # unstage, keep the changes
git restore app.js           # ⚠ DISCARD local changes (no undo)
git rm old.txt / git mv a.txt b.txt   # delete / rename and stage it
```

## 4. Saving: `git commit`

```bash
git commit -m "Add email validation to the sign-up form"
git commit                   # opens your editor for a subject + body
git commit -am "…"           # stage all MODIFIED tracked files and commit (not new files)
```

![A good commit message: an imperative subject under 50 characters, a blank line, a body explaining why, and Closes #142; bad examples "fix", "changes", "WIP asdf" are crossed out](commit-message.svg)

**Rules for good commits:**
1. **One commit = one purpose** (a fix, a feature, a refactor), never all three.
2. **Subject in the imperative**, ≤ 50 characters, no period: "Fix…", "Add…", "Remove…".
3. **Body explains *why*** when it's not obvious. The diff already shows *how*.
4. Commit **often**: small commits are easier to review, find and revert.

> Many teams use **Conventional Commits**: `feat: add price filter`, `fix: handle empty cart`, `docs: …`, `refactor: …`.

## 5. Reading the history

```bash
git log                              # full
git log --oneline --graph --all      # compact, with branches
git log -p -- src/cart.js            # commits (with diffs) that touched a file
git log --author="Ana" --since="2 weeks ago"
git show e5f6a7b                     # one commit: message + diff
git blame src/cart.js                # who last changed each line (and in which commit)
```

## 6. A typical session

```widget
{ "type": "flow", "src": "daily-flow.json" }
```

## 7. .gitignore

```gitignore
# build output and dependencies
target/
build/
node_modules/

# IDE and OS files
.idea/
.vscode/
.DS_Store

# secrets and local config
.env
*.log
application-local.yml
```

- Patterns: `*.log` (any .log), `build/` (a folder), `!keep.log` (exception), `/root-only.txt`.
- `.gitignore` doesn't affect files that are **already tracked**: run `git rm --cached file` first.
- Committed a secret and pushed it? **Rotate it**: removing it from the latest commit doesn't remove it from history.

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `git add .` without looking | `git status` + `git diff` first, or `git add -p` |
| Giant commits mixing fixes, features and formatting | One purpose per commit |
| Messages like "fix", "changes", "update" | Imperative, specific, ≤ 50 chars |
| `git restore` on work you wanted | It's gone; commit or stash first |
| Forgetting `.gitignore` until `node_modules` is committed | Create it in the first commit |
| `git commit -am` expecting new files to be included | `-a` only stages already-tracked files |

## Key takeaways

- Loop: **status → diff → add → commit**, several times a day.
- `git diff` = unstaged changes; **`git diff --staged`** = what you're about to commit.
- `git add -p` builds focused commits; `git restore` discards, `git restore --staged` unstages.
- Messages: **imperative**, short subject, body explains **why**.
- `.gitignore` for build output, IDE files and **secrets**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
