# Remotes & Pull Requests

> **In one sentence:** a **remote** (usually `origin`, on GitHub) is the shared copy of the repository; you **`fetch`** to see what others did, **`pull`** to bring it into your branch, **`push`** to share your commits, and you get your work into `main` through a reviewed **pull request**.

## 1. Local and remote

![Your laptop has a working directory, a local main and origin/main; git push sends commits to GitHub's main, git fetch updates origin/main, and git pull is fetch plus merge](local-remote.svg)

```bash
git clone git@github.com:team/shop.git     # full copy + a remote called origin
git remote -v                              # list remotes and their URLs
git remote add upstream <url>              # add another one (common with forks)
```

| Command | What it does | Changes your files? |
| --- | --- | --- |
| `git fetch` | Downloads new commits and updates `origin/*` | ❌ Never: always safe |
| `git pull` | `fetch` + `merge` into your current branch | ✅ |
| `git pull --rebase` | `fetch` + replay your commits on top (linear history) | ✅ |
| `git push` | Sends your commits to the remote branch | ❌ (changes the remote) |

> `origin/main` is a **bookmark**: where `main` was on GitHub at your **last fetch**. It's not live.

## 2. Ahead, behind, diverged

![Ahead by 2: just push. Behind by 2: pull (fast-forward). Diverged: both have new commits, so pull to combine them and then push](ahead-behind.svg)

```bash
git fetch
git status                  # Your branch is ahead of 'origin/main' by 2 commits.
git log --oneline main..origin/main    # what they have that I don't
git log --oneline origin/main..main    # what I have that they don't
```

## 3. Pushing a branch

```bash
git switch -c feature/password-reset
# … commits …
git push -u origin feature/password-reset   # first time: -u links local and remote branch
git push                                    # afterwards, just push
git push origin --delete feature/password-reset   # delete the remote branch
```

## 4. When your push is rejected

```widget
{ "type": "flow", "src": "rejected-flow.json" }
```

> ⚠ **Never `git push --force` to a shared branch**: it erases other people's commits. If you rewrote **your own** branch (after a rebase), use **`git push --force-with-lease`**, which refuses if someone else pushed in the meantime.

## 5. The pull request flow

![Seven steps: create a branch, commit, push with -u, open a pull request, review and CI, merge into main, and clean up; requested changes loop back to commit and push](pr-flow.svg)

**A good pull request:**
- **Small and focused**: one purpose, ideally under ~400 changed lines.
- A **title** like a commit subject, and a **description**: what, why, how to test, screenshots for UI.
- Linked to the **issue/ticket**.
- **Green CI** before asking for review; respond to every comment (fix it or explain).

**Merge options on GitHub:**

| Option | Result |
| --- | --- |
| **Create a merge commit** | All commits + a merge commit |
| **Squash and merge** | The whole PR becomes **one** commit on main (clean history) |
| **Rebase and merge** | Each commit replayed on main, no merge commit |

## 6. Forks (open source)

When you can't push to a repository: **fork** it (your copy on GitHub), clone your fork, add the original as `upstream`, push branches to your fork, and open the pull request **from your fork to the original**. Keep your fork updated with `git fetch upstream` + `git merge upstream/main`.

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `git push --force` after a rejection | `git pull --rebase`, test, push |
| Starting work without pulling | `git switch main && git pull`, then create your branch |
| Trusting `git status` without fetching | `git fetch` first |
| Huge pull requests mixing everything | Small PRs with one purpose |
| No description ("see code") | What, why, how to test |
| Pushing secrets | `.gitignore`; if pushed, **rotate** them |

## Key takeaways

- `origin` = the shared remote; `origin/main` = your last-fetched view of it.
- **fetch** = look (safe); **pull** = fetch + merge/rebase; **push** = share.
- Rejected push → **pull (rebase)**, resolve, test, push. Never force on shared branches.
- Work reaches `main` through **small, described, reviewed pull requests** with green CI.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
