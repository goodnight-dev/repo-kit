# 0002. Update only the files a repository has not changed

- Status: accepted
- Date: 2026-12-07

## Context

Templates change: a rule is tightened, a link moves, a field is added.
A repository that took a copy earlier should be able to take the
change, but some copies have been edited on purpose since repo-kit
wrote them, and an update must not throw those edits away. The
manifest records a hash of the text repo-kit wrote for each file
([ADR 0001](0001-copies-and-a-manifest.md)), so repo-kit can tell an
untouched copy from an edited one.

Not every file should follow its template for good, either. A license
or a code of conduct should match the standard exactly, while a README
or a contributing guide is a starting point that each repository makes
its own.

## Decision

repo-kit follows the rule that Debian's package manager applies to
configuration files:

- **A copy that still matches its recorded hash** has not been
  changed, so `repo-kit update` replaces it with the template's
  current text and records the new hash.
- **A copy that no longer matches** has been edited. repo-kit leaves
  it as it is, shows the change the template made since the copy was
  written, and leaves the merge to the person or agent running it.

Each template is one of two kinds:

- **Synced files** follow their template under the rule above.
  Examples: the license, the code of conduct, CODEOWNERS, the issue
  forms, the EditorConfig, and `.gitattributes`.
- **Seeded files** are copied once and then belong to the repository.
  Examples: the README, the contributing guide, the security policy,
  the CI workflows, and the ESLint config. repo-kit records them in
  the manifest but never updates them.

## Considered alternatives

- **Overwrite every copy.** Simple, and every repository matches its
  templates after each run, but the next update loses every deliberate
  edit, so a repository could not keep a difference.
- **Never update.** Copies stay as they were written. Nothing is lost,
  but nothing improves either, and the drift the manifest exists to
  stop comes back.
- **A three-way merge now.** With the old template text as the base,
  `git merge-file` could carry a template change into an edited copy,
  as Copier does. It is the natural next step, but it needs the old
  template text at hand, a policy for conflicts in config files, and
  the simple rule working first, so it is deferred rather than
  rejected.

## Consequences

- An update never discards an edit: it replaces only copies that the
  repository has not touched.
- An edited synced file needs a person or an agent to merge the
  template's change, with repo-kit showing what changed.
- The recorded hash decides what counts as unchanged, so the manifest
  is committed together with the copies.
- A seeded file can drift from its template without a report, by
  design.
- Synced sections inside a repository's own files, such as one block
  of a `.gitignore`, are outside this rule for now.

## Links

- [ADR 0001](0001-copies-and-a-manifest.md): the copies and the
  manifest
- [Debian Policy, configuration files](https://www.debian.org/doc/debian-policy/ch-files.html#configuration-files):
  the rule this follows
