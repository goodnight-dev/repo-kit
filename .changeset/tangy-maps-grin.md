---
'@goodnight-dev/repo-kit': minor
---

`repo-kit add` and `repo-kit init` name every value that nothing
gives, with the flag for each, in one message, rather than stopping at
the first. A new repository needs at least `--codeowners` and
`--conduct`, which nothing can detect, so `init` names both at once.
