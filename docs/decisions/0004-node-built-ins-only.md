# 0004. No runtime dependencies: only Node's built-ins

- Status: superseded by [0012](0012-own-zero-dependency-packages.md)
- Date: 2026-12-07

## Context

repo-kit runs with `npx` in other repositories, started by people, by
coding agents, and by CI. Whatever it needs at runtime is downloaded
on a fresh run and becomes part of each repository's supply chain,
outside that repository's lockfile.

A command-line tool usually reaches for an argument parser, a color
library such as chalk, and a prompt library such as inquirer or clack.
Node now covers each of these needs:

- `util.parseArgs` parses options and positionals, in a strict mode
  that rejects an unknown option.
- `util.styleText` colors text only when the stream is a terminal that
  supports color, and it honors `NO_COLOR` and `FORCE_COLOR`.
- `node:readline/promises` asks a question and awaits the answer.

Agents and CI run without a terminal. A tool that stops to ask a
question there hangs, or fails in a way that is hard to read.

## Decision

The published package has no runtime dependencies, and nothing from
npm is bundled into its build. repo-kit uses Node's built-ins:
`util.parseArgs` for arguments, `util.styleText` for color, and
`node:readline/promises` for its one confirmation.

repo-kit never needs a prompt. It detects what it can: the owner and
the repository from the git remote, the copyright holder from git's
`user.name`, and the stacks from the files present. Flags override
what it detects, and `--yes` skips the confirmation. With no terminal
attached, it never prompts: when it would have to ask, it refuses and
names the flag that answers the question.

Output is plain text, with no emojis or status glyphs, and color only
where the terminal supports it.

The checks hold this in place: the lint refuses `dependencies` in
`package.json`, and the build fails if anything from `node_modules`
would end up in the bundle.

## Considered alternatives

- **chalk for color.** Widely used and well tested, but
  `util.styleText` already does what repo-kit needs, including the
  checks for a terminal and for the environment variables.
- **inquirer or clack for prompts.** Rich interactive prompts, but
  repo-kit should rarely ask anything and never without a terminal,
  and both draw status glyphs that repo-kit's plain-text output leaves
  out.
- **Bundling the libraries into the build.** Keeps `dependencies`
  empty, but the bundled code no longer shows up in any lockfile or
  audit, and a fix in it means a new release of repo-kit.

## Consequences

- `npx` fetches one package with nothing behind it, and a repository
  that runs repo-kit has nothing extra to audit.
- A few conveniences are written by hand, such as the usage text and
  the confirmation, and tests cover them.
- The oldest supported Node release decides which built-ins are
  available, and `engines` in `package.json` states it.
- Agents and CI see the same behavior as a person at a terminal,
  without ever waiting on a prompt.

## Links

- [Node.js: `util.parseArgs`](https://nodejs.org/api/util.html#utilparseargsconfig)
- [Node.js: `util.styleText`](https://nodejs.org/api/util.html#utilstyletextformat-text-options)
- [Node.js: the promises API of `readline`](https://nodejs.org/api/readline.html#promises-api)
