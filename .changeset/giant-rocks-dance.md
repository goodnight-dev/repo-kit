---
'@goodnight-dev/repo-kit': minor
---

Add the `.gitattributes` template, one text for every repository: LF
line endings for every text file, `binary` for common image, font, and
PDF files, the lockfiles of pnpm, uv, Carton, and Go marked as
generated, and git's diff drivers for Go, Markdown, Perl, and Python.
`repo-kit init` writes it with the other templates.
