---
'@goodnight-dev/repo-kit': minor
---

Add the pull request template, the first seeded template:
`repo-kit add` and `repo-kit init` write it once, and from then on its
text is the repository's own, so `repo-kit check` reports it only when
it is missing. `init` records a pull request template that the
repository already has as its own, and `repo-kit --help` lists each
template with its kind, synced or seeded.
