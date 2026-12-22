# Contributing to repo-kit

repo-kit is in early development. This guide covers how work is
planned, committed, reviewed, and merged, and the checks every change
passes.

Everyone taking part agrees to follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

You need Node.js 26, the version in `.nvmrc`, or a current release of
Node.js 24, and pnpm 12. `package.json` pins the exact pnpm version,
and pnpm switches to it on its own.

```sh
pnpm install  # dependencies, and the git hooks
pnpm check    # format, lint, typecheck, knip, test, build,
              # check:package, check:copies
```

`pnpm check` runs the same checks as CI. The git hooks, which lefthook
installs through the `prepare` script, run on every commit and push:

- **pre-commit:** ESLint fixes and then Prettier formats the staged
  files, one after the other.
- **commit-msg:** commitlint checks the message.
- **pre-push:** `pnpm check` runs in full, since a change can break a
  file it never touched.

The lint reads one file at a time. `pnpm knip` reads the whole
package, and fails on a file, an export, a type, a dependency, or a
catalog entry that nothing uses, and on an import cycle.

The build writes the bin to `dist/cli.mjs` and checks `package.json`
against it with publint. `pnpm check:package` lists the files the
package would publish and fails on any file but the bin, the
templates, `README.md`, `LICENSE`, and `package.json`. The last step,
`pnpm check:copies`, runs the built `repo-kit check` on this
repository, which records its own copies of the templates.

Other scripts: `pnpm test:watch` reruns the tests as files change,
without measuring coverage, and `pnpm lint:fix` and
`pnpm format:write` apply the fixes the checks would ask for. Node
runs the sources directly, so `node src/cli.ts --help` tries a change
without a build.

Every dependency version lives in the catalog in
`pnpm-workspace.yaml`, and `package.json` refers to it with
`catalog:`. pnpm installs a release only once it is three days old,
except for packages in the `@goodnight-dev` scope, and refuses a
release whose trust level is lower than the package's earlier
releases. The published package has no runtime dependencies, and the
lint fails if `package.json` declares one. The build bundles nothing
from npm but the packages that `tsdown.config.ts` names: packages of
the `@goodnight-dev` scope that declare no dependencies of their own,
each a devDependency at an exact version (ADR 0012).

## Workflow

Every change starts from an issue, opened from one of the forms: bug
report, feature request, or task. Branch off `main` with a name made
of the Conventional Commits type, the issue number, and a short slug:

```text
<type>/<issue>-<slug>
```

For example, `feat/12-check-command`. One issue gets one branch and
one pull request. Keep pull requests small enough to review in one
sitting.

## Commits

Commits follow
[Conventional Commits](https://www.conventionalcommits.org/).
commitlint checks each message in the commit-msg hook, and CI checks
every commit of a pull request again:

- The header is `type(scope): subject`, at most 72 characters, with
  the subject in the imperative and no closing period.
- A scope is optional. When there is one, it is one of the scopes
  listed in `commitlint.config.ts`, such as `cli`.
- The body says what changed and why. commitlint reads a body line
  that starts with a word and a colon as a footer, so rewrap such a
  line.
- The last line is a trailer that names the issue, spelled
  `refs: #<issue>` in lowercase. It links the commit to the issue
  without closing it; the pull request closes it. A closing keyword
  never goes in a commit message.

```text
feat(cli): add the check command

Report each copy as current, behind its template, or different, so a
repository sees its drift without changing anything.

refs: #12
```

Every commit is signed, and the ruleset on `main` blocks the merge of
a pull request with an unsigned commit. Set up
[commit signing](https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-commits)
before the first push.

## Pull requests

Push the branch and open a pull request against `main`. The template
asks for `Closes #<issue>`, which closes the issue when the pull
request merges, for what changed and why, and for how it was checked.
GitHub requests a review from the code owners.

A pull request that changes the published package, in a way a user of
repo-kit would notice, includes a changeset. Run `pnpm changeset`,
pick the bump, `patch`, `minor`, or `major`, and write the changelog
entry for users, not for the history. Commit the file it adds to
`.changeset/`. Without a terminal, flags answer the questions:
`pnpm changeset --patch @goodnight-dev/repo-kit -m "<entry>"`. A
change to the tests, the docs, or the tooling alone needs none.

CI runs four checks on every pull request: `check (node 24)` and
`check (node 26)` run `pnpm check`, `commitlint` checks every commit,
and `workflows` checks the workflow files with actionlint and zizmor.
A ruleset on `main` holds the merge until all four pass on a branch
that is up to date with `main`, and until every review thread is
resolved.

Pull requests merge with **Create a merge commit**, the only method
the repository allows. A merge commit keeps every commit of the branch
as it was, with its signature. A rebase merge would re-create the
commits without their signatures, and a squash merge would fold them
into one commit that GitHub signs. `git log --first-parent main` still
reads as one entry per pull request.

## Code style

ESLint and Prettier settle style at their strictest settings, and the
pre-commit hook fixes what it can. Every rule is an error, and the
lint fails on any warning. A few rules are worth knowing before the
linters point them out:

- **Numbers:** every number gets a name, as a `const` or as the key of
  an object literal, in tests too. Only -1, 0, and 1 go without one.
  Numbers of four digits or more take separators: `1_000`. The digits
  of a hexadecimal number go in fours, so a code point keeps the
  digits of its `U+` form: `0xd800`, `0x10_ffff`.
- **Escapes:** an escape in a regular expression names its code point,
  with its letters in uppercase: `\u{A9}`, not `\xA9` or `\u{a9}`.
- **Doc comments:** in TSDoc's form, with `*` at the start of each
  line, and a comment with one line of text on one line:
  `/** The help text. */`. The lint asks for both, and rejects a tag
  that none of JSDoc, TSDoc, or TypeDoc defines, or that a type makes
  redundant, such as `@type`.
- **Complexity:** a function's cyclomatic complexity stays at 10 or
  below, its blocks nest at most 3 deep, and its callbacks at most 4.
- **Parameters:** a function takes at most three. One that needs more
  takes an options object, which names each argument where it is
  called.
- **TODOs:** a TODO or a FIXME names its issue, as `TODO(#123)`, or
  the lint fails.
- **Order:** imports, object keys, and other lists are sorted in
  natural order; `pnpm lint:fix` sorts them. Imports come in groups:
  packages and Node's built-ins, then parent folders, then the same
  folder. A type import is a statement of its own, right before the
  value import of the same module.
- **Types:** TypeScript runs with every strictness flag it offers, and
  an export carries its type, so a declaration file could be written
  from each file on its own.
- **Markdown:** prose wraps at 70 columns. Prettier wraps it.
- **YAML:** lines wrap at 100 columns, which leaves room for a
  workflow's commands and conditions. Prettier wraps them.

A rule may be broken at one site, a line or a function, never a whole
file or the whole repository, and the override says why after `--`.
Performance is a valid reason, for complexity among others, when the
override names the cost it avoids. The lint enforces the form: a
directive names its rules, an `eslint-disable` has a matching
`eslint-enable`, and a directive without a reason, an unused one, or
an inline config comment fails. A long reason continues on the next
lines of a block comment:

```ts
/* eslint-disable-next-line complexity -- One pass over the manifest
   reads each file once; split up, it would read them twice. */
```

A zizmor finding in a workflow is ignored the same way, with a comment
on the line zizmor reports, `# zizmor: ignore[<audit>] <reason>`,
never in `.github/zizmor.yml`.

## Tests

Tests sit beside the code they test, as `src/*.test.ts`, and run with
Vitest. A test fails when it makes no assertion, when it writes to
`console.error` or `console.warn`, or when Node emits a warning, such
as a deprecation, while it runs: `vitest.setup.ts` records each one
and fails the test once it ends. Nothing a test sets up outlives it:
before each test, every mock forgets its calls and gets its original
implementation back, and every stubbed environment variable and global
gets its value back. Files, and the tests in each file, run in a
random order, so a test that only passes after another one fails
sooner or later. The run prints its seed, and
`pnpm test --sequence.seed=<seed>` repeats that order.

A test that needs a git repository makes one with
`temporaryRepository()` from `src/testing.ts`, in a temporary folder
that is removed when the test ends. Git there reads no global or
system configuration, and no environment variable points it at another
repository. A git hook that runs in a linked worktree sets `GIT_DIR`,
and without that guard, git in a test run by the pre-push hook would
work on this repository's own `.git`.

A test runs a command with `capture()`, from the same file, which
returns the exit code and what the command wrote. Given an answer,
`capture()` runs the command at a terminal where that answer is typed
in reply to its question, and the question goes to standard output, as
at a real terminal. Without one, standard input is not a terminal, as
in CI.

`pnpm test` also measures how much of the package's code the tests
run, and fails when it falls below the thresholds in
`vitest.config.ts`. They started at what the tests covered when the
check began, rounded down to a whole percent. Raise a threshold when
the tests cover more; never lower one.

## Templates

The templates live in `templates/`, each at the path its copy is
written to, and ship in the package. Each one is a valid file of its
own type, so the checks above cover the templates too. A value that
differs between repositories is a placeholder, its name between
braces, such as `{holder}` in the license, as
[ADR 0009](docs/decisions/0009-placeholder-spelling.md) records. A
value never sits in text that a formatter rewraps, and a test renders
each template with the shortest and the longest values, for every set
of stacks, and runs Prettier on the result. Prettier runs at this
repository's settings, at its defaults, at the widths that the
EditorConfig template sets, and, for YAML, at its defaults with prose
wrapped, since a repository may format its copy at any of them. A YAML
value that fits on its key's line within 80 columns holds at all of
them, and so does a Markdown link definition that fits on one line
within 70.

Lines that only some repositories need, such as Dependabot's entry for
npm, are a part for the stacks that need them, as
[ADR 0011](docs/decisions/0011-stack-parts-between-markers.md)
records. The part sits between a line that names its stacks, such as
`# repo-kit stacks: node, typescript, react`, and a `# repo-kit end`
line. A copy keeps the part when the repository has any of those
stacks, and never keeps the marker lines. Put a blank line before each
part's opening marker: a copy that leaves the part out drops that
blank line too, so the text around the part keeps its spacing. The
tests check that each part is closed, holds no other part, and names
only stacks that repo-kit knows. The markers are `#` comments, the
only kind repo-kit reads so far.

This repository applies the templates to itself. After a change to a
synced template, `node src/cli.ts add <file>` brings this repository's
copy in step; commit the copy and `.repo-kit/manifest.json` with the
template, since `pnpm check:copies` fails until they match. A new
template also goes in `templates` in `src/templates.ts`, with its
kind: synced, when every repository keeps to its text, or seeded, when
it is a starting point that each repository makes its own
([ADR 0002](docs/decisions/0002-update-unchanged-files-only.md)). It
goes in the usage text in `src/run.ts` and in the published files in
`scripts/check-package.ts` too. `node src/cli.ts add <file>` writes
this repository's copy, with `--force` where the repository already
has its own version of a synced file, and `node src/cli.ts init --yes`
records a seeded file that the repository already has as its own.

## Releases

[Changesets](https://github.com/changesets/changesets) decides each
version and writes `CHANGELOG.md` from the changesets that pull
requests add, as
[ADR 0005](docs/decisions/0005-changesets-for-versions.md) records.
Every push to `main` runs the release workflow,
`.github/workflows/release.yml`:

1. While changesets are pending, it opens the version pull request,
   `chore(release): version the package`, or brings it up to date with
   `main`. The pull request bumps the version, adds the changelog
   entries, and deletes the changesets. Its one commit is written by
   the workflow and signed by GitHub, and commitlint exempts its
   message from the issue trailer.
2. GitHub runs no workflow on a pull request that GitHub Actions
   opened until someone with write access approves it. When the
   release is ready, approve the waiting workflow runs in the pull
   request's merge box and wait for the four checks. Only the newest
   update of the pull request needs the approval.
3. Merging the version pull request publishes the release. The
   workflow builds, checks, and packs the package, publishes it to
   npm, tags the commit `v<version>`, and creates a GitHub release
   with the version's changelog entries.

The workflow publishes through npm's
[trusted publishing](https://docs.npmjs.com/trusted-publishers), as
[ADR 0007](docs/decisions/0007-trusted-publishing.md) records. npm
trusts `release.yml` in this repository, running in the `npm`
environment, which only `main` can deploy to, so no npm token exists
anywhere. The package's settings on npm also require two-factor
authentication and disallow tokens, so a token made elsewhere, such as
in a maintainer's account, cannot publish it. Each version on npm
carries a provenance attestation that links it to the commit and the
run that built it. Renaming the workflow file or the environment stops
publishing until the trusted publisher on npm is changed to match.

Version 0.0.0 was published by hand, once, to create the package.
Every later version comes from the release workflow.

## Security

Report a vulnerability privately, as [SECURITY.md](SECURITY.md)
describes, never in a public issue.

## License

By contributing, you agree that your contributions are licensed under
the [MIT License](LICENSE), the license of this repository.
