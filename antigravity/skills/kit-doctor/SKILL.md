---
name: kit-doctor
description: "Use to diagnose a senior-dev-kit installation in Antigravity — plugin state, rule triggers, the guard hook, and version drift. Read-only. Manually invoke when the kit misbehaves after an install or upgrade — verifies what is actually on disk instead of guessing."
disable-model-invocation: true
---

# kit-doctor

> Read-only: this skill never edits or creates files.

Diagnose the installation. Read-only — propose fixes, never apply them unasked.

1. LOCATE: `agy plugin list --json` — is `senior-dev-kit` installed and enabled? Its `path` is
   KIT_ROOT, where `agent_docs/`, `rules/` and `presets/` live.
2. VALIDATE: `agy plugin validate "KIT_ROOT" --json` must report no errors.
3. COUNT: under KIT_ROOT, `skills/*/SKILL.md`, `agents/*.md`, `rules/*.md`, `agent_docs/*.md`
   against the `Contents:` line in KIT_ROOT's `README.md`. Flag shortfalls (stale or truncated copy) and
   extras (user additions, not errors).
4. RULES: `rules/protocol.md`, `000-security.md` and `001-conventions.md` start with
   `trigger: always_on`; every other rule with `trigger: model_decision` and a description that
   names the files it covers.
5. GUARD: `KIT_ROOT/hooks.json` parses and runs `node scripts/guard.mjs`; `node --version` is 18 or
   newer (the hook runs on the user's Node). Dry-run it:
   `echo '{"toolCall":{"name":"read_file","args":{"Path":".env"}},"cwd":"."}' | node "KIT_ROOT/scripts/guard.mjs"`
   must print a `deny` decision. `/hooks` lists `senior-dev-kit-guard`.

## Output

```text
COMPONENT | EXPECTED | FOUND | ✓/⚠/✗
VERDICT: healthy | degraded — [list] | broken — [list]
FIX: [exact command per ✗]
```
