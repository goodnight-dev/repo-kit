# 0006. Work starts from an issue and lands with a merge commit

- Status: accepted
- Date: 2026-12-07

## Context

Every change to repo-kit should be traceable from a line of code back
to the reason it was made, and every commit on `main` should be one
that CI checked and that its author signed. Commits here are signed by
the person who makes them, and a pull request may hold several commits
that are meant to stay separate.

GitHub offers three ways to merge a pull request, and they treat a
branch's commits differently:

- A **merge commit** brings the branch's commits onto `main`
  unchanged, with their signatures, and records the pull request in a
  merge commit that GitHub signs.
- A **squash merge** replaces the branch's commits with one new
  commit, signed by GitHub rather than by its author.
- A **rebase merge** re-creates the branch's commits on `main`, and
  GitHub can't sign the commits it re-creates.

## Decision

- **An issue first.** Every change starts from an issue, opened from
  one of the issue forms. Its branch is named `<type>/<issue>-<slug>`,
  every commit ends with a `refs: #<issue>` trailer, and the pull
  request's description carries `Closes #<issue>`, so the issue closes
  when the pull request merges and not before.
- **Merge commits only.** Pull requests merge with a merge commit, the
  only method the repository allows. A ruleset on `main` requires
  signed commits, the four CI checks on a branch that is up to date
  with `main`, and resolved review threads.

## Considered alternatives

- **Issues only for larger work.** Less ceremony for a small fix, but
  the history loses the reason behind exactly the changes nobody
  remembers later, and the rule turns into a judgment call.
- **Squash merges.** One commit per pull request and a linear history,
  but the commits on `main` carry GitHub's signature instead of their
  author's, a pull request's separate commits fold into one, and git
  no longer sees a merged branch as merged.
- **Rebase merges.** A linear history that keeps the separate commits,
  but every merged commit loses its signature.

## Consequences

- Every commit names its issue, and every merged pull request closes
  one.
- Each commit on `main` keeps its author's signature, and what lands
  is exactly what CI checked.
- The history isn't linear. `git log --first-parent main` reads as one
  entry per pull request, `git bisect start --first-parent` steps
  through the merges, and `git revert -m 1` undoes a whole pull
  request.
- A branch has to be clean before it merges, since every commit on it
  lands for good.
- A small fix goes through the same steps as a large change: an issue,
  a branch, and a pull request.

## Links

- [`CONTRIBUTING.md`](../../CONTRIBUTING.md): the workflow, the
  commits, and the pull requests
- [GitHub: about merge methods](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github)
