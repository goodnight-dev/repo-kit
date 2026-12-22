# repo-kit

[![npm](https://img.shields.io/npm/v/@goodnight-dev/repo-kit)](https://www.npmjs.com/package/@goodnight-dev/repo-kit)
[![CI](https://github.com/goodnight-dev/repo-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/goodnight-dev/repo-kit/actions/workflows/ci.yml)

A command-line tool that copies a standard set of config and community
files into a repository and keeps them in step. Each repository owns
its copies. A manifest records what was written, so repo-kit can
report which copies still match their templates and update only the
ones nobody has edited.

## Status

Early development. `init`, `add`, `audit`, and `check` work with
fourteen templates: the license, the code of conduct, the contributing
guide, the security policy, the README, the EditorConfig,
`.gitattributes`, Dependabot's settings, and the GitHub files, which
are CODEOWNERS, the three issue forms with their `config.yml`, and the
pull request template. `add` and `check` came in 0.1.0, the first
release with commands, `init` and `.gitattributes` in 0.2.0, the
GitHub files in 0.3.0, the contributing guide and the security policy
in 0.5.0, the README in 0.6.0, Dependabot's settings and the stacks in
0.7.0, and `audit` in 0.9.0; version 0.0.0 on npm only holds the
package's name.

## Usage

Run repo-kit in a git repository. It works at the root of the work
tree, wherever in it it starts.

```sh
npx @goodnight-dev/repo-kit audit
npx @goodnight-dev/repo-kit init
npx @goodnight-dev/repo-kit check
```

`audit` compares the repository with every template and writes
nothing, so it needs neither a manifest nor a clone to throw away. It
reports each file as `check` would once `init` had recorded it:
current, missing, different from its template, or, for a seeded file,
the repository's own; a copy the manifest records gets the line that
`check` gives it. It takes the same values and stacks as `init`, and a
file whose template needs a value that nothing gives, such as the code
owners, is not compared: its line names the flag that gives the value.
It exits with 1 when a file falls short of its template. A release
that adds a template changes what `audit` reports, so CI runs `check`,
which compares only the copies a repository has recorded.

`init` writes each template whose file is missing, keeps each file the
repository already has, and records them all in
`.repo-kit/manifest.json`, which is committed with the copies. It
lists what it will do and asks first. `--yes` goes ahead without
asking; without a terminal to ask at, as in CI, `init` writes nothing
unless it has the flag. Run again, it brings in only the templates the
manifest does not record, such as one that a newer release adds.

GitHub also reads issue templates written in Markdown. Where a form is
missing and its folder, `.github/ISSUE_TEMPLATE/`, has a Markdown
template of the same name, such as `bug_report.md` for
`bug_report.yml`, `init` leaves the form out and records nothing for
it, so the template chooser does not list the same template twice.
`audit` names the Markdown template in the form's line, and still
counts the form as falling short. To take the form, remove the
Markdown template and run `add` with the form's path.

Some templates take values. The license takes the year and the
copyright holder: `--year` and `--holder` give them to `init`, `add`,
and `audit`, and without the flags, repo-kit takes the manifest's
recorded values, or else the current year and git's `user.name`. The
security policy takes the repository on GitHub, as `owner/name`, for
its link to private vulnerability reporting: `--repository` gives it,
and without the flag, repo-kit takes the recorded value, or else the
repository that an `origin` remote on github.com names, in any of
git's URL forms. The README takes the repository as well, for its CI
badge, and the repository's name, for its title: `--name` gives it,
and without the flag, repo-kit takes the recorded value, or else the
part of the repository after the slash, so `--repository` alone gives
both. Two values come only from a flag or the manifest. CODEOWNERS
takes the code owners, each a user, a team, or an email address, as in
`--codeowners "@user @org/team"`: nothing in a repository says who
should review it. The code of conduct takes the address for conduct
reports, as in `--conduct conduct@example.com`: repo-kit never reads
it from git, since a git email address is often a personal one and a
code of conduct is public. When values are missing, `init` and `add`
write nothing and name each one with its flag.

A template can have parts for stacks, what a repository is built with,
and a copy keeps only the parts for the repository's own stacks. There
are seven stacks, each found by what sits at the repository's root:
`docker` by a `Dockerfile`, `go` by `go.mod`, `node` by
`package.json`, `perl` by `cpanfile`, `python` by `pyproject.toml`,
`react` by a `package.json` that names `react` in its `dependencies`,
`devDependencies`, or `peerDependencies`, and `typescript` by
`tsconfig.json`. `--stacks` gives them to `init`, `add`, and `audit`,
as in `--stacks node,go`, and without the flag, repo-kit takes the
recorded stacks, or else, when it writes a template that has parts,
the stacks it finds, which it names. An empty list in the manifest,
which every manifest written before 0.7.0 holds, counts as none
recorded. repo-kit searches only the root: a repository whose code
sits in subfolders names its stacks with the flag, and keeps its own
Dependabot settings, since each entry of the template looks at the
root. `check` compares a copy with its template for the recorded
stacks, and never searches.

Each template is synced or seeded, and `repo-kit --help` lists which.
A synced copy follows its template, and `check` compares the two. A
seeded copy, such as the README, the pull request template, the
contributing guide, or the security policy, is a starting point that
the repository makes its own: repo-kit writes it once and records it,
and `check` only looks for it.

The issue forms apply the labels `bug`, `enhancement`, and `task`.
GitHub creates the first two in every repository; create `task` as
well, since GitHub skips a label that does not exist, and says
nothing.

Dependabot's settings, `.github/dependabot.yml`, have an entry for
GitHub Actions in every repository, and one for each ecosystem that
the stacks need: npm for `node`, `typescript`, or `react`, uv for
`python`, Go modules for `go`, and Docker for `docker`. Dependabot has
no ecosystem for Perl. Each entry runs weekly on Monday and holds a
new release for three days before it proposes it. Minor and patch
updates share one pull request, each major update gets its own, and
the titles take the form of Conventional Commits, such as
`chore(deps): bump ...`. zizmor's `dependabot-cooldown` audit asks for
seven days unless its settings say otherwise, so a repository that
runs zizmor sets the days to three in `.github/zizmor.yml`:

```yaml
rules:
  dependabot-cooldown:
    config:
      days: 3
```

`add <file>...` writes the templates named, and records them. `add`
replaces a file only when it already matches its template, or when it
is an unedited copy of an earlier version of it. `--force` replaces
any file, which is how a repository takes the template in place of a
file that `init` kept.

`check` reports each synced copy as current, behind its template,
different from it for a recorded reason, different with no reason, or
missing, and each seeded copy as the repository's own or missing. It
exits with 1 unless every synced copy is current or different for a
reason and every seeded copy is there. A synced file that `init` kept
is different with no reason until the repository takes the template or
says why it keeps its own. To keep a deliberate difference, add a
`reason` to the copy's entry in the manifest:

```json
{
  "template": "LICENSE",
  "blob": "1b0b656a889e9d912fe6588c3b878a4800a2e0a8",
  "reason": "Licensed under Apache 2.0, as the project began."
}
```

## Staying in step

`check` compares each copy with the templates of the release that runs
it, so a repository pins an exact version of repo-kit and runs `check`
with that version in CI. A new release then changes nothing until a
pull request moves the repository to it.

CI runs `check` in a job that has checked out the repository and set
up Node.js 24 or later. In a repository with a `package.json`, install
repo-kit as a development dependency, recorded at its exact version:

```sh
npm install --save-dev --save-exact @goodnight-dev/repo-kit
```

Add a script that runs `check`:

```json
{
  "scripts": {
    "check:copies": "repo-kit check"
  }
}
```

and run the script in CI after the install:

```yaml
- run: npm ci
- run: npm run check:copies
```

A script runs the command that the install put in `node_modules`, and
fails when the install is missing. Without the install,
`npx @goodnight-dev/repo-kit check` would download the newest release,
and `npx repo-kit check` would look up a different package, the one
that npm has under the name `repo-kit`.

A repository without a `package.json` names the version in the `npx`
call:

```yaml
- run: npx --yes @goodnight-dev/repo-kit@<version> check
```

`<version>` is the release that ran `init`;
`npx @goodnight-dev/repo-kit --version` prints the newest.

To move to a newer release, change the version in a pull request, and
take the new templates in the same pull request: `check` reports each
unedited copy whose template the release changed as behind its
template, `add <file>` brings in the new text, and `init`, run again,
brings in any template the release adds. Dependabot's npm entry
proposes each new release of a development dependency; a version in a
workflow's `run` line changes by hand.

## Development

Requires Node.js 24 or later and pnpm 12, pinned in `package.json`.

```sh
pnpm install  # also installs the git hooks
pnpm check    # format, lint, typecheck, knip, test, build,
              # check:package, check:copies
```

`pnpm check` runs the same checks as CI.

## Documentation

- [Decisions](docs/decisions/README.md): the architecture decision
  records, with the reasoning and the alternatives behind each choice.
- [Roadmap](docs/roadmap.md): the planned milestones.

## Contributing

Work starts from an issue and reaches `main` through a pull request.
[CONTRIBUTING.md](CONTRIBUTING.md) explains the workflow, the commit
conventions, and the checks. Everyone taking part follows the
[Code of Conduct](CODE_OF_CONDUCT.md), and security problems are
reported privately, as [SECURITY.md](SECURITY.md) describes.

## License

[MIT](LICENSE)
