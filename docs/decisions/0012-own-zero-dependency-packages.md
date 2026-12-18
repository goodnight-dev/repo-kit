# 0012. Declare no dependencies; bundle only the scope's zero-dependency packages

- Status: accepted
- Date: 2026-12-18

## Context

repo-kit runs with `npx` in other repositories, started by people, by
coding agents, and by CI. Whatever it needs at runtime is downloaded
on a fresh run and becomes part of each repository's supply chain,
outside that repository's lockfile.

[ADR 0004](0004-node-built-ins-only.md) answered with Node's
built-ins. `util.parseArgs` parses options and positionals, in a
strict mode that rejects an unknown option. `util.styleText` colors
text only when the stream is a terminal that supports color, and it
honors `NO_COLOR` and `FORCE_COLOR`. `node:readline/promises` asks a
question and awaits the answer. ADR 0004 also kept everything from npm
out of the build, because bundled code no longer shows up in any
lockfile or audit, and a fix in it means a new release of repo-kit.

Some of what repo-kit writes by hand already exists, with its own
tests, in packages published under repo-kit's own npm scope,
`@goodnight-dev`: the type guard that tells an object read from JSON
from an array or `null` is one. Those packages are built and published
from CI with provenance, as repo-kit is
([ADR 0007](0007-trusted-publishing.md)), and one that declares no
dependencies brings nothing else with it.

Agents and CI run without a terminal. A tool that stops to ask a
question there hangs, or fails in a way that is hard to read.

## Decision

The published package declares no dependencies. repo-kit uses Node's
built-ins: `util.parseArgs` for arguments, `util.styleText` for color,
and `node:readline/promises` for its one confirmation.

The build may bundle a package from repo-kit's own scope,
`@goodnight-dev`, when that package declares no dependencies of its
own. The package is a devDependency pinned to an exact version in the
catalog, and the build's list of packages it may bundle, tsdown's
`deps.onlyBundle`, names it. Nothing else from npm is bundled.

repo-kit never needs a prompt. It detects what it can: the owner and
the repository from the git remote, the copyright holder from git's
`user.name`, and the stacks from the files present. Flags override
what it detects and give what it cannot, and `--yes` skips the
confirmation. With no terminal attached, it never prompts: when it
would have to ask, it refuses and names the flag that answers the
question.

Output is plain text, with no emojis or status glyphs, and color only
where the terminal supports it.

The checks hold this in place: the lint refuses `dependencies` in
`package.json`, and the build fails if anything from `node_modules`
that its list does not name would end up in the bundle, including a
named package's own dependencies.

## Considered alternatives

- **chalk for color.** Widely used and well tested, but
  `util.styleText` already does what repo-kit needs, including the
  checks for a terminal and for the environment variables.
- **inquirer or clack for prompts.** Rich interactive prompts, but
  repo-kit should rarely ask anything and never without a terminal,
  and both draw status glyphs that repo-kit's plain-text output leaves
  out.
- **Bundling any library into the build.** Keeps `dependencies` empty,
  but code from other publishers no longer shows up in any lockfile or
  audit, and a fix in it means a new release of repo-kit.
- **Runtime dependencies on the scope's own packages.** `npx` would
  fetch each one too, outside the lockfile of the repository that runs
  repo-kit, like any other dependency.
- **Writing every helper by hand, as under ADR 0004.** Nothing new
  goes into the build, but each helper is a second copy of tested
  code, free to drift from it.
- **The whole scope on the build's list.** Less to change when a
  package is added, but a new package from the scope could then be
  bundled without a reviewed change to the build.

## Consequences

- `npx` still fetches one package with nothing behind it. The bundled
  code is part of repo-kit's own published file, so a repository that
  runs repo-kit has nothing extra to audit.
- A bundled package shows in repo-kit's lockfile and audit, and
  Dependabot proposes its updates. An update reaches users in
  repo-kit's next release, as any change does.
- If a bundled package gains a dependency, the build fails, and
  repo-kit stays on an older version or stops using the package.
- A bundled package must support every Node release that `engines` in
  `package.json` allows.
- A few conveniences are still written by hand, such as the usage text
  and the confirmation, and tests cover them.
- The oldest supported Node release decides which built-ins are
  available, and `engines` in `package.json` states it.
- Agents and CI see the same behavior as a person at a terminal,
  without ever waiting on a prompt.

## Links

- Supersedes [ADR 0004](0004-node-built-ins-only.md)
- [ADR 0007](0007-trusted-publishing.md), on how repo-kit is published
- [tsdown: dependencies](https://tsdown.dev/options/dependencies)
- [Node.js: `util.parseArgs`](https://nodejs.org/api/util.html#utilparseargsconfig)
- [Node.js: `util.styleText`](https://nodejs.org/api/util.html#utilstyletextformat-text-options)
- [Node.js: the promises API of `readline`](https://nodejs.org/api/readline.html#promises-api)
