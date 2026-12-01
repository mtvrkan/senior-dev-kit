---
name: kit-setup
description: "Confirm Senior Dev Kit is fully active in Antigravity — the plugin carries its rules, agents, skills and guard hook itself, so there is nothing extra to install. Run once after installing or updating the plugin, or when /kit-doctor reports a component missing."
disable-model-invocation: true
---

# kit-setup

The Antigravity plugin needs no setup step: its rules, custom agents, skills and PreToolUse guard
load from the plugin directory. This skill only confirms that and says what to do if not.

1. LIST: run `agy plugin list --json` and find `senior-dev-kit`. Not listed → it was never
   installed: tell the user to run
   `agy plugin install https://github.com/mtvrkan/senior-dev-kit/tree/main/antigravity`. Listed
   but `"enabled": false` → `agy plugin enable senior-dev-kit`.
2. COUNT: compare the entry's `skills`, `agents` and `rules` with the `Contents:` line in
   KIT_ROOT's `README.md`. Fewer, or `agents` lists `ROUTING` → that copy is the
   repository root converted from Claude Code, or an old install: run the install command above
   again — it replaces the installed copy.
3. RESTART: a newly installed plugin directory is discovered at startup only — tell the user to
   start a new session if this one began before the install.

## Output

```text
∙ plugin: enabled|disabled|missing · skills N · agents N · rules N
NEXT: <the one command still needed, or "nothing — run /kit-doctor any time">
```
