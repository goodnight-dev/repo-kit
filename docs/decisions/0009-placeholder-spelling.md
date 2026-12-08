# 0009. Spell a placeholder as `{name}`, outside rewrapped text

- Status: accepted
- Date: 2026-12-08

## Context

[ADR 0003](0003-templates-as-plain-files.md) keeps each template a
valid file of its own type, with placeholders for the few values that
differ between repositories. A placeholder has to leave the file valid
wherever it appears, and never resemble a GitHub Actions expression.
ADR 0003 left its spelling to the first templates.

The candidates, tried in the files repo-kit writes:

- In Markdown, Prettier turns `__NAME__` into bold, `**NAME**`, and
  the lint reads `[name]` as a link to a reference that does not
  exist.
- In YAML, a plain value cannot start with `{`, `%`, or `@`, so a
  placeholder at the start of a value needs quotes, whatever its
  spelling.
- In a workflow's `run` steps, `$name` is the shell's own syntax for a
  variable, so a placeholder could not be told from a variable that
  the step uses.

A repository also formats its copies. Markdown wraps at 70 columns
here, so a value of another length inside a paragraph moves its line
breaks: the rendered paragraph is no longer what Prettier prints, and
the repository's formatter rewrites a copy that nobody edited, which
`check` then reports as edited.

## Decision

A placeholder is a value's name in lowercase letters between braces,
such as `{holder}` and `{year}` in the license. repo-kit replaces each
one with the repository's value when it writes the copy. A template
uses only names that repo-kit knows, which the tests check.

Where a placeholder goes, the file stays valid: in YAML, a value that
starts with a placeholder is quoted, and in code or data such as JSON,
a placeholder sits inside a string.

A value never sits where its length can move a line break. In
Markdown, it goes in a heading or in a paragraph of its own that holds
one link, never inside wrapped text or a link reference definition,
which Prettier also breaks once it grows too long. A test renders each
template with the shortest and the longest values and runs Prettier,
with this repository's config, on the result, which has to come back
unchanged.

## Considered alternatives

- **`{{ name }}`**, the spelling of most template engines. ADR 0003
  rules it out, since it resembles an Actions expression.
- **`%name%`.** Valid in the same places as `{name}`, but in a URL it
  reads as percent-encoding.
- **`$name`.** Valid anywhere in YAML, but in a workflow's steps it is
  the shell's own variable syntax.
- **`__NAME__` and `[name]`**, which Markdown changes or flags.
- **A hash that ignores whitespace**, so that a rewrapped copy still
  matches. It would also miss an edit that only changes indentation,
  which in YAML can move a key into another block.

## Consequences

- `{owner}` reads the way GitHub's own documentation writes the parts
  of a URL, as in `/repos/{owner}/{repo}`.
- A template keeps values out of its prose: its text says "the
  repository" rather than the repository's name.
- A template that wraps a value fails the tests before it ships.
- The test uses this repository's Prettier config, the standard the
  templates carry. A repository that formats with other settings may
  reformat a copy, and then keeps it with a reason, or takes the
  standard settings.

## Links

- [ADR 0003](0003-templates-as-plain-files.md): templates as plain
  files
- [ADR 0008](0008-manifest-format.md): the manifest, which records the
  values
