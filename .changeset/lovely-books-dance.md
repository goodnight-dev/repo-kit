---
'@goodnight-dev/repo-kit': minor
---

Add `repo-kit init`, which writes each template that is missing, keeps
each file the repository already has, and records them all in
`.repo-kit/manifest.json`, so `repo-kit check` then reports every
difference from the templates. It lists what it will do and asks once:
`--yes` goes ahead without asking, and without a terminal it writes
nothing and names `--yes`. Run again, it brings in only the templates
the manifest lacks. `check` now suggests `repo-kit init` when a
repository has no manifest.
