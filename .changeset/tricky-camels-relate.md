---
'@goodnight-dev/repo-kit': minor
---

Add the CODEOWNERS template, which asks the code owners to review
every pull request. `repo-kit add` and `repo-kit init` take the owners
from `--codeowners`, such as `--codeowners "@user @org/team"`, or from
the manifest once it records them, and refuse without them, since
nothing in a repository says who should review it. Each owner has to
be a user, a team, or an email address.
