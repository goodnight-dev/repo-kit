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
pnpm check    # format, lint, typecheck, test, build, check:package
```

`pnpm check` runs the same checks as CI. The git hooks, which lefthook
installs through the `prepare` script, run on every commit and push:

- **pre-commit:** ESLint fixes and then Prettier formats the staged
  files, one after the other.
- **commit-msg:** commitlint checks the message.
- **pre-push:** `pnpm check` runs in full, since a change can break a
  file it never touched.

The build writes the bin to `dist/cli.mjs` and checks `package.json`
against it with publint. The last step, `pnpm check:package`, lists
the files the package would publish and fails on any file but the bin,
`README.md`, `LICENSE`, and `package.json`.

Other scripts: `pnpm test:watch` reruns the tests as files change, and
`pnpm lint:fix` and `pnpm format:write` apply the fixes the checks
would ask for. Node runs the sources directly, so
`node src/cli.ts --help` tries a change without a build.

Every dependency version lives in the catalog in
`pnpm-workspace.yaml`, and `package.json` refers to it with
`catalog:`. pnpm installs a release only once it is three days old,
except for packages in the `@goodnight-dev` scope, and refuses a
release whose trust level is lower than the package's earlier
releases. The published package has no runtime dependencies, and the
lint fails if `package.json` declares one.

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
  Numbers of four digits or more take separators: `1_000`.
- **Complexity:** a function's cyclomatic complexity stays at 10 or
  below.
- **Order:** imports, object keys, and other lists are sorted in
  natural order; `pnpm lint:fix` sorts them.
- **Types:** TypeScript runs with every strictness flag it offers, and
  an export carries its type, so a declaration file could be written
  from each file on its own.
- **Markdown:** prose wraps at 70 columns. Prettier wraps it.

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

## Releases

repo-kit has no releases yet. The package is not published, and `main`
is the only version.

## Security

Report a vulnerability privately, as [SECURITY.md](SECURITY.md)
describes, never in a public issue.

## License

By contributing, you agree that your contributions are licensed under
the [MIT License](LICENSE), the license of this repository.
