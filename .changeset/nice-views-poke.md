---
'@goodnight-dev/repo-kit': minor
---

Add the security policy template, a seeded one: `SECURITY.md` says
which versions get security fixes and links to the repository's
private vulnerability reporting on GitHub. The link takes the
repository as a value, `owner/name`, which repo-kit reads from an
`origin` remote on GitHub, in any of git's URL forms, or takes from
`--repository`, such as `--repository octo-org/octo-repo`. With an
origin on another host, or none, `repo-kit add` and `repo-kit init`
need the flag.
