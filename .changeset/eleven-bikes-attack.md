---
'@goodnight-dev/repo-kit': minor
---

Give the EditorConfig template each language's conventions: YAML at
100 columns, four-space indentation for Python and Perl, and tabs for
Go and Makefiles, with no line limit for Go and trailing whitespace
kept in patches. `repo-kit check` reports a copy of the earlier
template as behind it, and `repo-kit add .editorconfig` updates an
unedited copy.
