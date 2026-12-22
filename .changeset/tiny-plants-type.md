---
'@goodnight-dev/repo-kit': minor
---

`repo-kit audit` compares a repository with every template and writes
nothing, so it needs neither a manifest nor a clone to throw away. For
a copy the manifest records, it prints the line that `check` prints;
for any other template, the line that `check` would print once `init`
had recorded the file as it stands. It takes the value and stack flags
that `init` takes. A synced file whose template needs a value that
nothing gives, such as the code owners, gets a line that names the
flag, and every other template is still compared. It exits with 1 when
a file falls short of its template. Without a manifest,
`repo-kit check` now names `audit` as well as `init`.
