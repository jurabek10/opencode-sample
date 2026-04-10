---
description: Review recent changes for spec alignment and issues
agent: reviewer
subtask: true
---


Review the codebase for alignment with @docs/spec.md.

If git history is available, prioritize files changed recently:

!`git diff --name-only HEAD 2>/dev/null || true`

Focus on blocking issues first, then should-fix, then nits. No file edits.
