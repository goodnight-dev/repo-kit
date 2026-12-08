# 0001. Copy files into each repository and record them in a manifest

- Status: accepted
- Date: 2026-12-07

## Context

Repositories that follow one standard carry the same files: a license,
a code of conduct, issue forms, an EditorConfig, git hooks,
Dependabot's settings, and the lint and format configs. When each copy
is kept up by hand, the copies drift. The same intent ends up in
several versions, an improvement made in one repository never reaches
the others, and nothing in a repository says whether a file still
matches the standard or was changed on purpose.

The repositories can also differ for good reasons. A rule that suits
one stack can be wrong for another, so a repository needs a way to
keep a deliberate difference and to say why it keeps it.

## Decision

repo-kit writes the standard files into each repository as ordinary
copies that the repository owns: they are committed, read, linted, and
edited like any other file. Next to them, repo-kit keeps a manifest in
the repository that records, for each file it wrote:

- the template the file came from;
- a hash of the text it wrote;
- the values it filled in, such as the owner and the copyright holder;
  and
- the repository's stacks, which select the parts of each template
  that apply.

A repository marks a deliberate difference by recording its reason in
the manifest. With the manifest, `repo-kit check` reports each file as
current, behind its template and safe to update, different with a
recorded reason, or different without one.

The manifest's name and format are settled with the first commands.

## Considered alternatives

- **A shared configuration package.** Each repository imports its
  configs from one versioned package, such as a shared ESLint config.
  Updates arrive with a dependency bump, but the effective config
  hides behind an import, and a repository that needs to differ has to
  override the package instead of editing its own file. A package also
  covers only what a tool can import: a license, a code of conduct,
  issue forms, and workflows have to be files in the repository.
- **Copier.** Renders a template into a repository, records the
  answers given, and updates later with a three-way merge. It is the
  closest model, but its Jinja placeholders make most templates
  invalid files until they are rendered, `{{ }}` collides with GitHub
  Actions' `${{ }}`, and it brings a Python toolchain into
  repositories that may not use one.
- **cruft.** Adds a `check` command for CI to cookiecutter templates,
  with the same template syntax and toolchain as Copier.
- **Projen.** Generates the files from code and owns them: the next
  run overwrites a generated file, so a repository can't keep an edit
  in place.
- **plop, a template repository, or giget.** Each copies files once,
  at creation. None records what it wrote, so none can report drift or
  update a copy later.

## Consequences

- Every repository holds readable, editable copies, checked by its own
  linters and formatters.
- Drift is visible: `repo-kit check` can run in CI and fail on a
  difference that has no recorded reason.
- Each repository carries one more file, the manifest, which has to
  stay in step with the copies.
- A template change reaches a repository only when someone runs
  repo-kit there and merges the result. Nothing changes behind a
  repository's back.

## Links

- [Copier](https://copier.readthedocs.io/),
  [cruft](https://cruft.github.io/cruft/), and
  [Projen](https://projen.io/): the tools weighed above
