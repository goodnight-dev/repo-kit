# 0010. Keep a repository's own files, recorded by the text repo-kit would write

- Status: accepted
- Date: 2026-12-12

## Context

`add` writes each template named on its command line. It records a
file when it writes it, or when the file already matches its template,
and it refuses to replace a file that differs unless `--force` says
to. A repository that already has its own license, code of conduct, or
EditorConfig cannot be recorded as it is: `add` either refuses its
files or replaces them. Every repository that predates repo-kit has
such files.

`init` brings a repository under repo-kit in one step: it writes each
template that is missing and records every file. It must not change a
file the repository already has, since the file may differ on purpose,
and only the repository can say whether it takes the template or keeps
its own text for a reason. Until the repository says, `check` has to
report the difference.

The manifest records each copy by its template, its `blob`, the git
blob id of the text repo-kit wrote, and a `reason` when the repository
keeps a difference on purpose ([ADR 0008](0008-manifest-format.md)).
`check` compares a copy with its template, rendered with the recorded
values, and then with its blob: a copy that matches its blob but not
its template is behind its template and unedited, and one that matches
neither is different, with or without a reason. The `update` that
comes later replaces a copy that still matches its blob, and leaves
any other for a person or an agent to merge
([ADR 0002](0002-update-unchanged-files-only.md)).

## Decision

`init` changes no file that exists. For each template, it:

- writes the file when it is missing, and records the text it wrote,
  as `add` does;
- records the file when it already matches its template; and
- keeps the file when it differs from its template, and records it
  with the blob id of the text repo-kit would have written there: the
  template, rendered with the repository's values.

A kept file matches neither its template nor its blob, so `check`
reports it as different from its template, with no reason recorded,
until the repository takes the template with `add --force` or records
its reason in the manifest. `update` treats it as an edited copy and
never replaces it.

A copy the manifest already records stays as it is, file and entry
alike, so running `init` again changes nothing an earlier run
recorded, and brings in only the templates the manifest lacks, such as
one that a newer release of repo-kit adds.

## Considered alternatives

- **Record the file's own blob id.** The entry would describe the file
  as it is, but `check` would report the file as behind its template
  and unedited, as if repo-kit had written it, and `update` would
  replace the repository's own text, which ADR 0002 exists to prevent.
- **A new key that marks a kept file, with no blob.** The entry would
  say plainly that repo-kit never wrote the file, but a release
  refuses a key it does not know, so the key would raise the
  manifest's format to 2, and a repository that pins an earlier
  release could no longer read its own manifest.
- **Replace a file that differs, as `add --force` does.** One step to
  the standard, but it discards text the repository may keep on
  purpose, and the difference would show only in its history, never in
  `check`.
- **Refuse, as `add` does without `--force`.** Nothing changes by
  accident, but a repository with its own files could never be
  recorded as it is, and `init` would not help the repositories that
  need it most.

## Consequences

- `init` brings an existing repository under repo-kit without changing
  a file, and `check` then lists each difference from the standard. In
  a clone, the two together audit a repository.
- The manifest cannot tell a kept file from a copy edited since
  repo-kit wrote it: each differs from both its template and its blob.
  `check` reports the two alike, and a message from `add` has to fit
  both.
- A kept file's blob id is not in the repository's history, since its
  text was never committed, so `git cat-file blob <id>` finds nothing.
  The later `update` has no text as written to compare with, and has
  to show the kept file's whole difference from its template instead.
- `init` needs the repository's values even for a file it keeps: a
  kept license still records the text with the year and the copyright
  holder filled in. For a value it cannot detect, `init` stops and
  names the flag that gives it, as `add` does.

## Links

- [ADR 0002](0002-update-unchanged-files-only.md): the update rule,
  which leaves an edited copy alone
- [ADR 0008](0008-manifest-format.md): the manifest, and the blob id
  it records for each copy
