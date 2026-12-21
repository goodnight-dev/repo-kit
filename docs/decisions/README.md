# Architecture decision records

This folder holds repo-kit's
[architecture decision records](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
(ADRs). An ADR captures one decision: what was chosen, the context
that drove it, the alternatives considered, and the consequences
accepted with it. ADRs explain the why; the code shows the what.

## When to write one

Write an ADR when a decision:

- constrains future code, so a new contributor would ask why;
- had real alternatives that were considered and rejected; or
- is hard to reverse, or reversing it has hidden costs.

Routine refactors, dependency updates, bug fixes, and style
preferences don't need one.

## Format

Each ADR follows
[Nygard's template](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions),
plus a "Considered alternatives" section from
[MADR](https://adr.github.io/madr/). Copy [`template.md`](template.md)
to start a new one. Keep each ADR to one decision; when two decisions
are related, write two ADRs and link them.

## Numbering

Files are named `NNNN-kebab-case-slug.md`, with a four-digit number
issued in order. Numbers are never reused, even when an ADR is
superseded or deprecated.

## Lifecycle

- **proposed:** under discussion and not yet binding.
- **accepted:** in force; the code follows it.
- **superseded by NNNN:** replaced by a newer ADR, which links back to
  this one.
- **deprecated:** no longer applies, and nothing replaces it.

A merged ADR is append-only. To change a decision, write a new ADR
that supersedes it. Typo fixes, broken links, and status changes are
fine.

## Index

| ADR                                          | Decision                                                                  | Status             |
| -------------------------------------------- | ------------------------------------------------------------------------- | ------------------ |
| [0001](0001-copies-and-a-manifest.md)        | Copy files into each repository and record them in a manifest             | accepted           |
| [0002](0002-update-unchanged-files-only.md)  | Update only the files a repository has not changed                        | accepted           |
| [0003](0003-templates-as-plain-files.md)     | Keep templates as plain files of their own type                           | accepted           |
| [0004](0004-node-built-ins-only.md)          | No runtime dependencies: only Node's built-ins                            | superseded by 0012 |
| [0005](0005-changesets-for-versions.md)      | Versions and changelogs from Changesets, not commits                      | accepted           |
| [0006](0006-issues-and-merge-commits.md)     | Work starts from an issue and lands with a merge commit                   | accepted           |
| [0007](0007-trusted-publishing.md)           | Publish only from CI, through npm trusted publishing                      | accepted           |
| [0008](0008-manifest-format.md)              | Record each copy in `.repo-kit/manifest.json`, by git blob id             | accepted           |
| [0009](0009-placeholder-spelling.md)         | Spell a placeholder as `{name}`, outside rewrapped text                   | accepted           |
| [0010](0010-keep-a-repositorys-own-files.md) | Keep a repository's own files, recorded by the text repo-kit would write  | accepted           |
| [0011](0011-stack-parts-between-markers.md)  | Keep each stack part inside its template, between markers                 | accepted           |
| [0012](0012-own-zero-dependency-packages.md) | Declare no dependencies; bundle only the scope's zero-dependency packages | accepted           |
| [0013](0013-audit-without-writing.md)        | Audit a repository with a command that writes nothing                     | accepted           |
