# Roadmap

repo-kit is built in milestones. Each milestone is a set of issues,
and the work itself is tracked in those issues and their pull
requests. M1 to M4 lead to 1.0.0, and on GitHub
[M1](https://github.com/goodnight-dev/repo-kit/milestone/1),
[M2](https://github.com/goodnight-dev/repo-kit/milestone/2),
[M3](https://github.com/goodnight-dev/repo-kit/milestone/3), and
[M4](https://github.com/goodnight-dev/repo-kit/milestone/4) list their
issues and show how far each one is. The decisions behind the plan are
in [`docs/decisions`](decisions/README.md).

## M0: foundations

The repository, set up to the standard it will carry, before any
feature code:

- the package, its checks, and CI (#1);
- issue forms, the pull request template, and the community files
  (#2);
- the founding decisions and this roadmap (#3); and
- releases through Changesets and npm trusted publishing (#4).

## M1: the first commands

- `add` and `check`, the manifest, and the first templates: the
  license, the code of conduct, and the EditorConfig. repo-kit records
  its own copies, and `pnpm check` checks them (#13);
- 0.1.0, published to npm (#17);
- a section per language in the EditorConfig template, which stays one
  text for every repository (#26);
- `init`, for a new or an existing repository, which keeps the files a
  repository already has, with the `.gitattributes` template (#16);
- templates for CODEOWNERS, the issue forms, and the pull request
  template (#14);
- the code of conduct's address for reports as a value, so the
  template carries no address of its own (#32);
- templates for the contributing guide and the security policy (#15);
- the README template (#37);
- the template for Dependabot's settings, with an entry for each
  ecosystem the stacks need, and the stacks themselves: seven names
  for what a repository is built with, which repo-kit finds at the
  repository's root or takes from a flag, and records (#38); and
- a decision record that lets the build bundle zero-dependency
  packages from repo-kit's own organization, as an exception to ADR
  0004, and the first such package, used where the manifest is parsed.
  The published package still declares no dependencies (#53).

M1 is done when `init` writes the whole set of community files into an
empty repository, `check` passes there, and the release that carries
them is on npm.

## M2: existing repositories

M2 starts with `audit` (#83), a command that compares a repository
with every template and writes nothing, so it needs neither a manifest
nor a clone to throw away. It reports each file as `check` would once
`init` had recorded it: missing, current, different from its template,
or, for a seeded file, the repository's own.

repo-kit is then run on repositories that already hold their own
versions of these files (#67): `audit` shows how each one differs,
`init` adds the manifest, and `check` reports each difference, so a
repository can take the template, or keep its own file with a reason.
Each repository pins its version of repo-kit and runs `check` in CI.
What those runs turn up shapes the templates. M2 is done when `check`
passes in CI on each repository's default branch.

## M3: `update`

`update` (#68) replaces each synced copy that a repository has not
changed, and leaves an edited copy as it is, printing what its
template changed since the copy was written, so that whoever runs it
can merge the change
([ADR 0002](decisions/0002-update-unchanged-files-only.md)). It never
touches a seeded copy. A decision record settles how it shows a
template's change. M3 is done when a template change reaches each
repository from M2 through `update`, with no edited copy overwritten.

## M4: the 1.0 contract

- a review of every command, flag, exit code, and manifest field, to
  rename what needs it before 1.0 freezes them (#69);
- a next step in every error message: the command, flag, or file that
  fixes the problem (#70);
- a reference page for every command, flag, exit code, template,
  stack, value, and manifest field, with a test that keeps
  `repo-kit --help` in step with it (#72);
- a decision record for the manifest's compatibility rule (#71);
- CI on macOS as well as Linux, and on Node 24.0.0, the oldest release
  the package allows (#73);
- prereleases published to npm under the `next` tag (#74);
- npm set to refuse tokens for the package, so that nothing stored
  anywhere can publish it (#75); and
- the first release candidate, `1.0.0-rc.0`, with the release notes of
  1.0.0 and a security policy that names the supported 1.x line (#76).

## 1.0

1.0.0 is planned for 2027 Q2. It freezes the contract repo-kit keeps
with every repository it writes into:

- the commands `init`, `add`, `audit`, `check`, and `update`, with
  their flags and exit codes;
- the manifest's format 1, which every 1.x release reads; and
- the templates' paths, kinds, and placeholders, and the stack names
  that select their parts.

Template text keeps improving in minor releases. When a template's
text changes, `check` reports each copy of the old text as behind and
fails, so each repository pins the exact version of repo-kit it runs,
and takes the new text by moving the pin and running `update`. `audit`
compares every template a release carries, so a template that a minor
release adds changes what it reports. CI runs `check`, which compares
only the copies a repository has recorded. 1.x supports Node 24 and
later, on macOS and Linux, and drops a Node line only in a major
release, after that line's end of life. Security fixes go into the
latest 1.x release.

Before 1.0.0, the release candidate is pinned in the repositories from
M2 for 30 days, with `check` in their CI and at least one template
change carried into each by `update`. A fix is a new release
candidate, and a breaking change starts the 30 days again.

## After 1.0

Each of these can come in a 1.x minor release, since none of them
breaks the contract:

- templates for the tooling configs, with parts per stack: the Node
  and TypeScript ones in 1.1 (Prettier, lefthook, commitlint, the base
  TypeScript config, and `.nvmrc`), and later a seeded `.gitignore`
  and the tools of the other stacks;
- seeded workflows, for CI and for releasing a package;
- synced sections inside a repository's own files, such as one block
  of a `.gitignore` or pnpm's release-age settings, with a manifest
  format beside format 1 for the repositories that use them;
- a three-way merge for edited copies, with the old template text as
  the base;
- machine-readable output, such as `check --json`; and
- an interactive mode at a terminal, in which `init` asks for each
  value it cannot find, and what to do with each file that differs
  from its template: take the template, or keep the file and record
  why. It never asks where no one can answer: when standard input or
  standard output is not a terminal, or `CI` is set, every command
  works as it does without it.
