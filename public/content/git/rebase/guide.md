# Rebase & Clean History

> **In one sentence:** **`git rebase`** takes your commits and **replays them on top of another commit** (usually the latest `main`), giving a **straight-line history**; **`rebase -i`** lets you **squash, reword, reorder or drop** commits before a pull request; and the **golden rule** is to **never rebase commits that someone else already has**.

## 1. Merge vs. rebase

Both bring the latest `main` into your feature branch. The **code** ends up the same; the **history** looks different.

![Both start from main with commit C and feature with D and E; merge joins them with a merge commit M, rebase replays D and E after C as new commits D' and E' in a straight line](merge-vs-rebase.svg)

```bash
git switch feature/password-reset
git rebase main          # replay my commits on top of the latest main
```

| | `git merge main` | `git rebase main` |
| --- | --- | --- |
| History | True history + a merge commit | A straight line |
| Your commits | Unchanged | **Replaced by new copies** (new ids) |
| Conflicts | Resolved once, in the merge commit | Resolved **commit by commit** |
| Safe on shared branches? | ✅ Yes | ❌ No |

## 2. What rebase does, step by step

```widget
{ "type": "flow", "src": "rebase-flow.json" }
```

```bash
# a conflict stopped the rebase:
git status                 # shows the conflicting files
# … edit the files, remove the markers …
git add src/LoginService.java
git rebase --continue      # go on with the next commit
git rebase --abort         # or: put everything back as it was before
```

> 💡 **`git pull --rebase`** = fetch + rebase your local commits on top of the remote ones. No more "Merge branch 'main' of github.com…" commits. Make it the default: `git config --global pull.rebase true`.

## 3. Interactive rebase: clean up before the PR

Your branch has commits like *"fix typo"*, *"wip"*, *"debug logs"*. Before asking for a review, tidy them:

```bash
git rebase -i HEAD~4       # edit the last 4 commits
git rebase -i main         # edit every commit since main
```

![The todo list of git rebase -i with pick, fixup, reword and drop, turning four messy commits into two clean ones](interactive.svg)

| Command | Effect |
| --- | --- |
| `pick` | Keep the commit as it is |
| `reword` | Keep it, but edit the message |
| `squash` | Combine with the previous commit, edit the combined message |
| `fixup` | Combine with the previous commit, **discard** this message |
| `drop` | Delete the commit |
| `edit` | Stop at this commit so you can change it |

> The list is **oldest first** (the opposite of `git log`). Reorder lines to reorder commits.

**Small fixes to the last commit:**

```bash
git add forgotten-file.txt
git commit --amend --no-edit     # add it to the last commit
git commit --amend -m "Better message"
```

**Planned fixups:**

```bash
git commit --fixup a1b2c3d        # "fixup! Add password reset endpoint"
git rebase -i --autosquash main   # Git puts it in the right place for you
```

## 4. The golden rule

![If you rebase commits that a teammate already pulled, your history has new copies while theirs still has the originals, so their next pull duplicates commits](golden-rule.svg)

> 🟢 **Rebase your own private branch** as much as you want, even after pushing it, if nobody else works on it.
> 🔴 **Never rebase `main`** or any branch other people have pulled.

After rebasing a branch you already pushed, a normal push is rejected (the history changed). Use:

```bash
git push --force-with-lease     # ✅ refuses if someone else pushed in the meantime
git push --force                # ❌ overwrites whatever is there
```

## 5. So, which one?

A common team policy:
1. **Your feature branch:** `git pull --rebase` / `git rebase main` to stay up to date; `rebase -i` to clean up before the PR.
2. **The pull request:** merged with **"Squash and merge"** or **"Create a merge commit"** on GitHub.
3. **`main` and shared branches:** never rewritten; protected against force push.

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Rebasing `main` or a shared branch | Rebase only your own branch; merge shared ones |
| `git push --force` after a rebase | `git push --force-with-lease` |
| Panicking in the middle of a conflict | `git rebase --abort` puts everything back |
| `git commit` during a rebase conflict | `git add` + `git rebase --continue` |
| Amending a commit that's already on `main` | Make a new commit (or `git revert`) |
| Fear of losing work | `git reflog` still has the old commits (see *Undoing Things*) |

## Key takeaways

- **Rebase** replays your commits on a new base: same changes, **new commits**, straight history.
- **Merge** keeps the true history and never rewrites anything.
- **`rebase -i`**: `pick`, `reword`, `squash`, `fixup`, `drop`: clean commits before the review.
- Conflict → fix, `git add`, `git rebase --continue` (or `--abort`).
- **Golden rule:** never rebase commits others have; use `--force-with-lease` on your own branch.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
