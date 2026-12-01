# Senior Dev Kit — Antigravity plugin

Generated from the kit's Claude Code sources by `scripts/gen-antigravity.mjs`. Do not edit files
here; change the source (or `scripts/antigravity/overrides/`) and regenerate.

Contents: 37 skills, 8 agents, 13 rules (3 always on), 19 reference docs in `agent_docs/`.

## Install

One command, no clone — `agy` fetches the plugin folder straight from GitHub:

```bash
agy plugin install https://github.com/mtvrkan/senior-dev-kit/tree/main/antigravity
```

Start a new session afterwards; a new plugin is discovered at startup. Nothing else to set up —
`/kit-doctor` verifies the install. Antigravity's `/plugin` marketplace lists only Google's curated
catalog, which is why the kit installs by URL.

Give it the `antigravity` folder, not the repository root: the root URL makes `agy` convert the
Claude Code plugin instead, which loads without the protocol, the path-scoped rules or a working
guard hook.

Update: run the same command again — it replaces the installed copy. To stay on a release, put its
tag in place of `main`. Remove: `agy plugin uninstall senior-dev-kit`.

From a clone instead (to edit the kit, or offline): `agy plugin install <clone>/antigravity`, or
inside a session `/plugin` → **Install from local directory…** → pick `antigravity/`.

## What maps to what

| Claude Code | Antigravity |
| --- | --- |
| `skills/*/SKILL.md`, `commands/*.md` | `skills/*/SKILL.md` (`name` + `description`; `when_to_use` folded into the description), invoked as `/name` |
| `disable-model-invocation: true` | kept as is |
| `agents/*.md` | `agents/*.md` subagents; `tools:` maps to native tools (`Edit` → `edit_file`, `Write` → `write_file`, `Bash` → `run_command`), so a read-only guard has no file-writing tool |
| `agents/ROUTING.md` | `agent_docs/ROUTING.md` (every file under `agents/` loads as an agent) |
| `global-CLAUDE.md` | `rules/protocol.md`, `trigger: always_on` |
| `rules/000`, `rules/001` (always loaded) | `trigger: always_on` |
| `rules/*.md` with `paths:` | `trigger: model_decision`, the patterns written into the description (agy 1.4.0 CLI sessions never load `trigger: glob` rules; the model opens a model_decision rule before touching a file it names) |
| `permissions.deny` (Bash, Read, Edit) | PreToolUse guard in `hooks.json` → `scripts/guard.mjs` denies the call |
| `permissions.ask` (`git push`, `gh pr create`) | the same guard answers `force_ask` (prompts every time, ignoring "Always allow") |
| `presets/*/CLAUDE.md` | `presets/*/AGENTS.md` |

Not carried over: the status line script, the per-agent model names (agents inherit the session's
model), and the `require-agent-model` hook (it guards a Claude Code default Antigravity does not
have). The guard needs Node 18+ on the machine.

Project working files stay where the Claude Code side of the kit keeps them (`.claude/TECH-DEBT.md`,
`.claude/PROJECT-MEMORY.md`, `.claude/HANDOFF.md`), so every tool shares them in one project.
