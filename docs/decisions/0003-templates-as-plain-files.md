# 0003. Keep templates as plain files of their own type

- Status: accepted
- Date: 2026-12-07

## Context

repo-kit's templates are the files it writes: YAML workflows and issue
forms, Markdown community files, JSON and TypeScript configs, an
EditorConfig. They are also files in this repository, which checks
everything it holds: Prettier formats it, ESLint lints it, and
actionlint and zizmor check the workflows.

Most template engines mark a placeholder with braces, such as
`{{ owner }}`. In YAML or JSON, a placeholder like that can make the
file invalid until it is rendered, and in a workflow it collides with
GitHub Actions' own `${{ }}` expressions.

Repositories also differ by stack. A TypeScript repository needs parts
that a Python or Go repository doesn't, and the parts they share
should be written once.

## Decision

Each template is a valid file of the type it produces, written the way
a repository would hold it, so this repository's formatters and
linters check the templates like any other file.

- Only a small, fixed set of values differs between repositories, such
  as the owner, the repository's name, the copyright holder, and the
  year. repo-kit fills those in when it writes a file. A placeholder
  is a token that leaves the file valid wherever it appears, and it
  never resembles a GitHub Actions expression. Its exact spelling is
  settled with the first templates.
- A template has a base that applies to every repository, plus parts
  per stack (Node, TypeScript, React, Python, Perl, Go, Docker) that
  add to it. The stacks recorded in the manifest select the parts.

## Considered alternatives

- **A template language** such as Handlebars, EJS, or Jinja.
  Conditionals and loops make any variation possible, but the
  templates stop being valid files of their own type: no formatter or
  linter can check them, and Actions expressions need escaping.
- **Templates built from code**, as Projen builds its files from
  objects. Every file comes out well formed, but a template is no
  longer something a reader can open and recognize, and a workflow or
  a Markdown file is awkward to express as code.

## Consequences

- The templates pass the same checks as every other file here, so a
  broken template fails CI before it reaches a repository.
- Variation is limited to the placeholders and the stack parts. A
  difference that needs logic becomes a stack part, or it stays in the
  repository's own copy with its reason in the manifest.
- The set of placeholders has to stay small, with a spelling that is
  safe in every file type repo-kit writes.

## Links

- [ADR 0001](0001-copies-and-a-manifest.md): the manifest, which
  records the values and the stacks
