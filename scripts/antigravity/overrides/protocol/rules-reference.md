## RULES REFERENCE

Rules live in `rules/` under KIT ROOT and load through Antigravity's own rule triggers: this
protocol, 000-security and 001-conventions are `always_on`; every other rule is
`trigger: model_decision` — listed by path, with the file patterns it covers in its description.
Before reading or editing a file one of those descriptions names, open that rule once and follow it
for every file of that kind for the rest of the session. Topics: 000-security · 001-conventions ·
100-web · 200-api · 300-testing · 400-mobile · 500-database · 600-devops · 700-observability ·
800-llm-safety · 900-performance · 1000-i18n (locale/catalog files only).
Harness-blocked vs. prompt-only enforcement: `rules/000-security.md` § PROTECTED FILES — in
Antigravity the deny lists run in the plugin's PreToolUse hook (`hooks.json`, `scripts/guard.mjs`).

KIT ROOT — every kit-internal path below (`agent_docs/…`, `rules/…`, `presets/…`) is relative to
the installed plugin directory, never to the project being worked on: by default
`~/.gemini/config/plugins/senior-dev-kit/`; `agy plugin list --json` prints the exact `path`. If
a kit path won't resolve, resolve it under KIT ROOT before giving up.

Lazy-load docs (all under agent_docs/, read on demand): architecture | design-system |
design-directions | testing-strategy | security-protocols | api-design-patterns | seo-patterns |
error-handling-patterns | from-scratch-guide | new-page-guide | new-screen-guide |
dep-check-guide | env-audit-guide | api-versioning-guide | zero-downtime-migration |
devops-security-guide | stack-commands | delegation-policy | ROUTING
