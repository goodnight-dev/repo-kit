---
'@goodnight-dev/repo-kit': minor
---

The issue forms and the code of conduct that `init` writes stay as
they are when Prettier formats them at its defaults, at the widths
that the EditorConfig template sets, or, for YAML, at 80 columns with
prose wrapped, so a new copy passes a repository's format check. Four
descriptions in the bug report and task forms are shorter, so each
fits on its key's line within 80 columns, and the code of conduct
links to version 2.1 of the Contributor Covenant directly. `check`
reports an unedited copy of the earlier text as behind its template,
and `repo-kit add <file>` updates it. A copy that Prettier has already
rewritten takes the new text with `--force`.
