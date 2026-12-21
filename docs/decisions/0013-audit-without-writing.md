# 0013. Audit a repository with a command that writes nothing

- Status: accepted
- Date: 2026-12-21

## Context

repo-kit carries a standard as a set of templates, and a repository
falls short of it wherever a file is missing or differs from its
template. Until now, finding out took two commands: `init` records a
repository's files without changing them
([ADR 0010](0010-keep-a-repositorys-own-files.md)), and `check` then
lists each difference. But `init` writes each missing file and the
manifest, so the two are safe to run only in a clone that is thrown
away afterwards. `init` also stops until it has every value, so the
code owners and the address for conduct reports have to be given
before anything is shown, even in a repository with neither file.
Without a manifest, `check` can only say to run `init`.

`check` is also the command a repository runs in CI, against the
release of repo-kit it pins. It compares only the copies the manifest
records, so a template that a newer release adds changes nothing it
reports until `init` records the template. From 1.0 on, its flags and
exit codes are frozen ([roadmap](../roadmap.md)).

## Decision

repo-kit has a command for audits, `audit`, which compares a
repository with every template the release carries and writes nothing:

- For a copy the manifest records, it prints the line `check` prints,
  compared with the recorded values and stacks.
- For any other template, it prints the line `check` would print if
  `init` had recorded the file as it stands, without writing anything.
  The values and stacks are the ones `init` would take: from the
  flags, then the manifest, then what repo-kit can detect. A missing
  file is missing; a synced file that differs from its template is
  different, with no reason recorded; and a seeded file is the
  repository's own, whatever its text
  ([ADR 0002](0002-update-unchanged-files-only.md)).
- A synced file whose template needs a value that nothing gives, such
  as the code owners, is not compared, and its line names the flag
  that gives the value. Every other template is still compared.
- It exits with 1 when a line fails, by the rules with which `check`
  fails a copy, or because a file was not compared for want of a
  value. It exits with 0 when no line fails, and with 2 for a usage
  error. It needs no manifest, and it takes the value and stack flags
  that `init` takes, and no others.

`check` keeps its rules, and stays the command for CI. Without a
manifest, it names `audit` as well as `init`. The flags and exit codes
of `audit` are part of the contract, but what it finds is not: a
release that adds a template, or a kind of finding, changes what it
reports, as a release that changes a template's text changes what
`check` reports.

## Considered alternatives

- **`check` compares every template when there is no manifest.** No
  new command, but `check` would take the value flags and work in two
  ways that its reader has to tell apart, and a manifest deleted by
  mistake would bring a report, in the command CI runs, where it now
  brings an error.
- **`init --dry-run`.** The least new code, since `init` already lists
  what it will do before it asks. But the audit would run under a
  command named for writing, its list says what `init` will do rather
  than where the repository falls short, and it would still stop for a
  missing value.
- **`init` and `check` in a clone, as before.** Nothing new to
  maintain, but every audit needs a clone, writes into it, and waits
  for every value first.
- **An `audit` that always exits with 0.** It could never fail a build
  that runs it, but scripts and agents would lose the one answer they
  need from it.

## Consequences

- An audit can run anywhere, in a clone, in a working copy, or in CI,
  and it changes nothing.
- The commands that 1.0 freezes are five. A repository that runs
  `audit` in CI, rather than `check`, can start to fail when it moves
  its pin to a release with a new template.
- The audit looks only at the templates' own paths. A file that a
  repository keeps elsewhere for GitHub to read, such as
  `.github/SECURITY.md`, is reported as missing at the root, and a
  setting that a template depends on, such as a label that an issue
  form applies, is not read at all. Either can come later without a
  change to the contract.

## Links

- [ADR 0002](0002-update-unchanged-files-only.md): the two kinds of
  template, and why a seeded copy is only looked for
- [ADR 0010](0010-keep-a-repositorys-own-files.md): how `init` records
  a repository's own files, which `audit` reports as `check` would
  after it
