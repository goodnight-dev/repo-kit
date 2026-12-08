# Roadmap

repo-kit is built in milestones. Each milestone is a set of issues,
and the work itself is tracked in those issues and their pull
requests. The decisions behind the plan are in
[`docs/decisions`](decisions/README.md).

## M0: foundations

The repository, set up to the standard it will carry, before any
feature code:

- the package, its checks, and CI (#1);
- issue forms, the pull request template, and the community files
  (#2);
- the founding decisions and this roadmap (#3); and
- releases through Changesets and npm trusted publishing (#4).

## M1: the first commands

- Templates for the community files: the license, the code of conduct,
  the contributing guide, the security policy, CODEOWNERS, the issue
  forms, the pull request template, the EditorConfig, and
  `.gitattributes`.
- `init`, for a new or an existing repository and its stacks;
  `add <file>`; and `check`, which reports each file as current,
  behind its template, different with a recorded reason, or different
  without one.
- repo-kit applies its own templates to itself, and CI runs `check` on
  it.
- 0.1.0, published to npm.

## M2: existing repositories

repo-kit is run on repositories that already hold their own versions
of these files: `init` adds the manifest and `check` reports each
difference, so a repository can take the template, or keep its own
file with a reason. What those runs turn up shapes the templates.

## M3: tooling configs

- Templates for Prettier, lefthook, commitlint, Dependabot, the base
  TypeScript config, and pnpm's release-age settings, with parts per
  stack: Node, TypeScript, React, Python, Perl, Go, and Docker.
- `update`, which replaces only the copies a repository has not
  changed ([ADR 0002](decisions/0002-update-unchanged-files-only.md)).

## Later

- Synced sections inside a repository's own files, such as one block
  of a `.gitignore`.
- A three-way merge for edited copies, with the old template text as
  the base.
