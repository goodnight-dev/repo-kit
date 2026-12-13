# @goodnight-dev/repo-kit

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
