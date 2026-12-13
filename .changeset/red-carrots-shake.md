---
'@goodnight-dev/repo-kit': minor
---

Add the issue form templates, each worded for any repository: a bug
report, a feature request, and a task, with `config.yml`, which turns
blank issues off. Their labels, `bug`, `enhancement`, and `task`,
carry no quotes, so Prettier leaves the forms as they are with either
quote style. The task form's `task` label has to exist in the
repository, since GitHub skips a label that does not.
