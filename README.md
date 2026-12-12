# repo-kit

[![CI](https://github.com/goodnight-dev/repo-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/goodnight-dev/repo-kit/actions/workflows/ci.yml)

A command-line tool that copies a standard set of config and community
files into a repository and keeps them in step. Each repository owns
its copies. A manifest records what was written, so repo-kit can
report which copies still match their templates and update only the
ones nobody has edited.

## Status

Early development. `init`, `add`, and `check` work with four
templates: the license, the code of conduct, the EditorConfig, and
`.gitattributes`. `add` and `check` came in 0.1.0, the first release
with commands, and `init` and `.gitattributes` in 0.2.0; version 0.0.0
on npm only holds the package's name.

## Usage

Run repo-kit in a git repository. It writes at the root of the work
tree, wherever in it it starts.

```sh
npx @goodnight-dev/repo-kit init
npx @goodnight-dev/repo-kit check
```

`init` writes each template whose file is missing, keeps each file the
repository already has, and records them all in
`.repo-kit/manifest.json`, which is committed with the copies. It
lists what it will do and asks first. `--yes` goes ahead without
asking; without a terminal to ask at, as in CI, `init` writes nothing
unless it has the flag. Run again, it brings in only the templates the
manifest does not record, such as one that a newer release adds. Run
in a clone of a repository, `init --yes` and then `check` show how
that repository differs from the templates.

The license takes the year and the copyright holder. `--year` and
`--holder` give them to `init` and `add`; without the flags, repo-kit
takes the manifest's recorded values, or else the current year and
git's `user.name`.

`add <file>...` writes the templates named, and records them. `add`
replaces a file only when it already matches its template, or when it
is an unedited copy of an earlier version of it. `--force` replaces
any file, which is how a repository takes the template in place of a
file that `init` kept.

`check` reports each recorded copy as current, behind its template,
different from it for a recorded reason, different with no reason, or
missing. It exits with 1 unless every copy is current or different for
a reason. A file that `init` kept is different with no reason until
the repository takes the template or says why it keeps its own. To
keep a deliberate difference, add a `reason` to the copy's entry in
the manifest:

```json
{
  "template": "LICENSE",
  "blob": "1b0b656a889e9d912fe6588c3b878a4800a2e0a8",
  "reason": "Licensed under Apache 2.0, as the project began."
}
```

## Development

Requires Node.js 24 or later and pnpm 12, pinned in `package.json`.

```sh
pnpm install  # also installs the git hooks
pnpm check    # format, lint, typecheck, test, build, check:package,
              # check:copies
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
