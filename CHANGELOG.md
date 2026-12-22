# @goodnight-dev/repo-kit

## 0.10.0

### Minor Changes

- b9ce600: The pull request template that `init` writes opens with a
  second comment, under the one for the title: each paragraph and list
  item goes on one line, since GitHub shows every line break in a
  description. The template is seeded, so `init` writes it only into a
  repository that has none, and a repository with a template of its
  own adds the comment itself.
- c004903: The issue forms and the code of conduct that `init` writes
  stay as they are when Prettier formats them at its defaults, at the
  widths that the EditorConfig template sets, or, for YAML, at 80
  columns with prose wrapped, so a new copy passes a repository's
  format check. Four descriptions in the bug report and task forms are
  shorter, so each fits on its key's line within 80 columns, and the
  code of conduct links to version 2.1 of the Contributor Covenant
  directly. `check` reports an unedited copy of the earlier text as
  behind its template, and `repo-kit add <file>` updates it. A copy
  that Prettier has already rewritten takes the new text with
  `--force`.
- 070f8a0: `init` and `audit` tell a Markdown issue template from a
  missing form. Where `.github/ISSUE_TEMPLATE/` has a Markdown
  template of the same name as a missing form, such as `bug_report.md`
  for `bug_report.yml`, `init` leaves the form out and records nothing
  for it, so GitHub's template chooser no longer lists the same
  template twice, and a later `init` with nothing else to do says so
  without asking. `audit` names the Markdown template in the form's
  line, and still counts the form as falling short. To take the form,
  remove the Markdown template and run `repo-kit add` with the form's
  path.

## 0.9.0

### Minor Changes

- f3ace42: `repo-kit audit` compares a repository with every template
  and writes nothing, so it needs neither a manifest nor a clone to
  throw away. For a copy the manifest records, it prints the line that
  `check` prints; for any other template, the line that `check` would
  print once `init` had recorded the file as it stands. It takes the
  value and stack flags that `init` takes. A synced file whose
  template needs a value that nothing gives, such as the code owners,
  gets a line that names the flag, and every other template is still
  compared. It exits with 1 when a file falls short of its template.
  Without a manifest, `repo-kit check` now names `audit` as well as
  `init`.

## 0.8.0

### Minor Changes

- 3ea0f4a: repo-kit's build now bundles `isRecord` from
  `@goodnight-dev/predicate`, a package from repo-kit's own npm scope
  that has no dependencies, in place of repo-kit's own check for an
  object read from JSON (ADR 0012). The published package still
  declares no dependencies, and every command behaves as before.

## 0.7.1

### Patch Changes

- 81464c9: repo-kit no longer crashes when the program reading its
  output exits before it has read everything, as `true` does at once
  and `head` does once it has its lines. It writes nothing more to
  that stream and exits with the command's own code, so
  `repo-kit check` piped to `head` still exits with 1 when a copy is
  out of step, and with 0 when every copy is current. Before, it
  printed Node's stack trace for `write EPIPE` and exited with 1, even
  after `--version`.

## 0.7.0

### Minor Changes

- e26a452: `repo-kit init` and `repo-kit add` find the repository's
  stacks when they write a template that has parts, such as the
  Dependabot template, and the manifest records none. They look at the
  repository's root: `docker` for a `Dockerfile`, `go` for a `go.mod`,
  `node` for a `package.json`, `perl` for a `cpanfile`, `python` for a
  `pyproject.toml`, `react` for a `package.json` that names React
  among its dependencies, and `typescript` for a `tsconfig.json`. They
  say what they found, `init` before it asks, and the manifest records
  it. `--stacks` names the stacks instead, such as `--stacks node,go`;
  a name that is none of the seven is a usage error that lists them.
- 1dd12ab: Add the Dependabot template, a synced one:
  `.github/dependabot.yml` has an entry for GitHub Actions in every
  repository, and one for each ecosystem that the repository's stacks
  need: npm for `node`, `typescript`, or `react`, uv for `python`, Go
  modules for `go`, and Docker for `docker`. Each entry runs weekly on
  Monday, holds a new release for three days before it proposes it,
  groups minor and patch updates in one pull request and each major in
  its own, and writes commit messages that start with `chore` and the
  scope. The part for each stack sits between markers in the template,
  and `repo-kit check` compares a copy with its template for the
  stacks the manifest records. A manifest that lists a stack repo-kit
  does not know is refused, as an unknown key is.

## 0.6.0

### Minor Changes

- 84835aa: Add the README template, a seeded one: `README.md` opens
  with the repository's name as its title and a badge for the CI
  workflow's status on the default branch, has sections for
  installing, developing, and the documentation, with comments that
  say what each holds, and ends with how to contribute and the
  license. The badge links to the repository on GitHub, which
  `--repository` or an `origin` remote on GitHub gives, as for the
  security policy. The name is the part of the repository after the
  slash, or what `--name` gives, such as `--name "Analytical Engine"`.
  Without a repository, `repo-kit add` and `repo-kit init` ask for
  `--repository` alone, since it gives the name too.

## 0.5.0

### Minor Changes

- 06da42f: Add the security policy template, a seeded one:
  `SECURITY.md` says which versions get security fixes and links to
  the repository's private vulnerability reporting on GitHub. The link
  takes the repository as a value, `owner/name`, which repo-kit reads
  from an `origin` remote on GitHub, in any of git's URL forms, or
  takes from `--repository`, such as
  `--repository octo-org/octo-repo`. With an origin on another host,
  or none, `repo-kit add` and `repo-kit init` need the flag.
- b0d78bf: Add the contributing guide template, a seeded one:
  `CONTRIBUTING.md` covers the path from issue to merge, with a branch
  per issue, Conventional Commits that end `refs: #<issue>`, signed
  commits, and pull requests that merge with a merge commit, and
  points to the code of conduct and the security policy. Comments mark
  where a repository describes its own setup, checks, tools, and
  releases. It takes no values.

## 0.4.0

### Minor Changes

- 636bcba: The code of conduct template no longer names a fixed
  address for conduct reports: `repo-kit add` and `repo-kit init` take
  it from `--conduct`, such as `--conduct conduct@example.com`, or
  from the manifest once it records it, and refuse without it, since a
  git email address is often a personal one and a code of conduct is
  public. The address sits in a paragraph of its own, so its length
  cannot move a line break. Until a repository that recorded the code
  of conduct gives the address, `repo-kit check` reports that the
  template needs it; for an unedited copy,
  `repo-kit add CODE_OF_CONDUCT.md --conduct <email>` gives it and
  updates the copy.
- 301e0df: `repo-kit add` and `repo-kit init` name every value that
  nothing gives, with the flag for each, in one message, rather than
  stopping at the first. A new repository needs at least
  `--codeowners` and `--conduct`, which nothing can detect, so `init`
  names both at once.

## 0.3.0

### Minor Changes

- 7115255: Add the issue form templates, each worded for any
  repository: a bug report, a feature request, and a task, with
  `config.yml`, which turns blank issues off. Their labels, `bug`,
  `enhancement`, and `task`, carry no quotes, so Prettier leaves the
  forms as they are with either quote style. The task form's `task`
  label has to exist in the repository, since GitHub skips a label
  that does not.
- a48243a: Add the pull request template, the first seeded template:
  `repo-kit add` and `repo-kit init` write it once, and from then on
  its text is the repository's own, so `repo-kit check` reports it
  only when it is missing. `init` records a pull request template that
  the repository already has as its own, and `repo-kit --help` lists
  each template with its kind, synced or seeded.
- d6c1a9b: Add the CODEOWNERS template, which asks the code owners to
  review every pull request. `repo-kit add` and `repo-kit init` take
  the owners from `--codeowners`, such as
  `--codeowners "@user @org/team"`, or from the manifest once it
  records them, and refuse without them, since nothing in a repository
  says who should review it. Each owner has to be a user, a team, or
  an email address.

## 0.2.0

### Minor Changes

- ed5bdb5: Give the EditorConfig template each language's conventions:
  YAML at 100 columns, four-space indentation for Python and Perl, and
  tabs for Go and Makefiles, with no line limit for Go and trailing
  whitespace kept in patches. `repo-kit check` reports a copy of the
  earlier template as behind it, and `repo-kit add .editorconfig`
  updates an unedited copy.
- 15302cc: Add the `.gitattributes` template, one text for every
  repository: LF line endings for every text file, `binary` for common
  image, font, and PDF files, the lockfiles of pnpm, uv, Carton, and
  Go marked as generated, and git's diff drivers for Go, Markdown,
  Perl, and Python. `repo-kit init` writes it with the other
  templates.
- 698fc9e: Add `repo-kit init`, which writes each template that is
  missing, keeps each file the repository already has, and records
  them all in `.repo-kit/manifest.json`, so `repo-kit check` then
  reports every difference from the templates. It lists what it will
  do and asks once: `--yes` goes ahead without asking, and without a
  terminal it writes nothing and names `--yes`. Run again, it brings
  in only the templates the manifest lacks. `check` now suggests
  `repo-kit init` when a repository has no manifest.

## 0.1.0

### Minor Changes

- b4d5692: Add `repo-kit add <file>...`, which writes each template
  named into the repository and records the copy in
  `.repo-kit/manifest.json`. The first templates are the license, the
  code of conduct, and the EditorConfig.
- d29a5a4: Add `repo-kit check`, which reports each recorded copy as
  current, behind its template, different from it for a recorded
  reason, different with no reason, or missing, and exits with 1
  unless every copy is current or different for a reason.
