---
'@goodnight-dev/repo-kit': minor
---

Add the Dependabot template, a synced one: `.github/dependabot.yml`
has an entry for GitHub Actions in every repository, and one for each
ecosystem that the repository's stacks need: npm for `node`,
`typescript`, or `react`, uv for `python`, Go modules for `go`, and
Docker for `docker`. Each entry runs weekly on Monday, holds a new
release for three days before it proposes it, groups minor and patch
updates in one pull request and each major in its own, and writes
commit messages that start with `chore` and the scope. The part for
each stack sits between markers in the template, and `repo-kit check`
compares a copy with its template for the stacks the manifest records.
A manifest that lists a stack repo-kit does not know is refused, as an
unknown key is.
