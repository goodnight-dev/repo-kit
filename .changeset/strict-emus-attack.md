---
'@goodnight-dev/repo-kit': patch
---

repo-kit no longer crashes when the program reading its output exits
before it has read everything, as `true` does at once and `head` does
once it has its lines. It writes nothing more to that stream and exits
with the command's own code, so `repo-kit check` piped to `head` still
exits with 1 when a copy is out of step, and with 0 when every copy is
current. Before, it printed Node's stack trace for `write EPIPE` and
exited with 1, even after `--version`.
