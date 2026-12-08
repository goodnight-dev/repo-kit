# repo-kit

[![CI](https://github.com/goodnight-dev/repo-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/goodnight-dev/repo-kit/actions/workflows/ci.yml)

A command-line tool that copies a standard set of config and community
files into a repository and keeps them in step. Each repository owns
its copies. A manifest records what was written, so repo-kit can
report which copies still match their templates and update only the
ones nobody has edited.

## Status

Early development. The commands described above are not built yet: for
now the command prints only its version and usage. Version 0.0.0 on
npm only holds the package's name; 0.1.0 will be the first release
with commands.

## Development

Requires Node.js 24 or later and pnpm 12, pinned in `package.json`.

```sh
pnpm install  # also installs the git hooks
pnpm check    # format, lint, typecheck, test, build, check:package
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
