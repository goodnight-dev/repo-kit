---
'@goodnight-dev/repo-kit': minor
---

repo-kit's build now bundles `isRecord` from
`@goodnight-dev/predicate`, a package from repo-kit's own npm scope
that has no dependencies, in place of repo-kit's own check for an
object read from JSON (ADR 0012). The published package still declares
no dependencies, and every command behaves as before.
