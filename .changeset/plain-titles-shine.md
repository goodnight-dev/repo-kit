---
'@goodnight-dev/repo-kit': minor
---

Add the README template, a seeded one: `README.md` opens with the
repository's name as its title and a badge for the CI workflow's
status on the default branch, has sections for installing, developing,
and the documentation, with comments that say what each holds, and
ends with how to contribute and the license. The badge links to the
repository on GitHub, which `--repository` or an `origin` remote on
GitHub gives, as for the security policy. The name is the part of the
repository after the slash, or what `--name` gives, such as
`--name "Analytical Engine"`. Without a repository, `repo-kit add` and
`repo-kit init` ask for `--repository` alone, since it gives the name
too.
