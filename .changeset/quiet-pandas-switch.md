---
'@goodnight-dev/repo-kit': minor
---

The code of conduct template no longer names a fixed address for
conduct reports: `repo-kit add` and `repo-kit init` take it from
`--conduct`, such as `--conduct conduct@example.com`, or from the
manifest once it records it, and refuse without it, since a git email
address is often a personal one and a code of conduct is public. The
address sits in a paragraph of its own, so its length cannot move a
line break. Until a repository that recorded the code of conduct gives
the address, `repo-kit check` reports that the template needs it; for
an unedited copy, `repo-kit add CODE_OF_CONDUCT.md --conduct <email>`
gives it and updates the copy.
