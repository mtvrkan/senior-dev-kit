#!/usr/bin/env node
/**
 * Generates the Antigravity plugin under `antigravity/` from the kit's Claude Code sources.
 *
 * Same contract as gen-codex.mjs: the Claude files under `claude/` stay the single source of truth
 * and nothing under `antigravity/` is edited by hand. Text with no mechanical translation lives in
 * `scripts/antigravity/overrides/`, the hook runtime in `scripts/antigravity/runtime/`.
 *
 * Antigravity loads more of the kit natively than Codex does, so this port needs no installer:
 * rules carry their own `trigger` (the protocol, 000 and 001 are `always_on`; every `paths:` rule
 * becomes `trigger: model_decision`), custom agents are plugin markdown, and the deny list runs as a
 * PreToolUse hook from the plugin's root `hooks.json`.
 *
 *   node scripts/gen-antigravity.mjs           write antigravity/
 *   node scripts/gen-antigravity.mjs --check   exit 1 if what is on disk differs from what would be written
 *   node scripts/gen-antigravity.mjs --lint    also list Claude-specific wording that survived translation
 */

import { Buffer } from 'node:buffer'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

import {
  ROOT,
  SRC,
  applyProtocolOverrides,
  createPatcher,
  lintLeftovers,
  list,
  parseFrontmatter,
  posix,
  read,
  sourceNames,
  walk,
  writeOrCheck,
  yamlString,
} from './lib/port.mjs'

const OUT = 'antigravity'
const OVERRIDES = join(ROOT, 'scripts', 'antigravity', 'overrides')
const RUNTIME = join(ROOT, 'scripts', 'antigravity', 'runtime')
// The guard's glob, tokenizer and deny-list matching are the same code the Codex guard runs.
const SHARED_RUNTIME = join(ROOT, 'scripts', 'codex', 'runtime', 'lib.mjs')
// Antigravity truncates a rule file past 24,000 bytes and demotes always-on rules past a shared
// 20,000-token budget to a path pointer; the build fails before either can happen silently.
const RULE_FILE_LIMIT = 24000
const ALWAYS_ON_LIMIT = 60000

const { skills: skillNames, commands: commandNames, agents: agentNames } = sourceNames()

// Ordered: the specific paths must be rewritten before the bare `~/.claude` and `CLAUDE.md` forms.
// `agents/ROUTING.md` moves to agent_docs/ because Antigravity loads every markdown file under a
// plugin's agents/ as a custom agent.
const REPLACEMENTS = [
  [/\$\{CLAUDE_PLUGIN_ROOT\}\//g, 'KIT_ROOT/'],
  [/\$\{CLAUDE_PLUGIN_ROOT\}/g, 'KIT_ROOT'],
  [/agents\/ROUTING\.md/g, 'agent_docs/ROUTING.md'],
  [/global-CLAUDE\.md/g, 'rules/protocol.md'],
  [/~\/\.claude\/CLAUDE\.md/g, '~/.gemini/config/AGENTS.md'],
  [/~\/\.claude\/rules\//g, 'KIT_ROOT/rules/'],
  [/~\/\.claude\/settings\.json/g, '~/.gemini/config/config.json'],
  [/~\/\.claude/g, '~/.gemini/config'],
  [/\.\/\.claude\/CLAUDE\.md/g, './AGENTS.md'],
  [/\.claude\/CLAUDE\.md/g, 'AGENTS.md'],
  [/\bCLAUDE\.md\b/g, 'AGENTS.md'],
  [/Claude Code/g, 'Antigravity'],
]

const { translate, assertAllUsed } = createPatcher(join(OVERRIDES, 'patches.json'), REPLACEMENTS)

const files = new Map()
const put = (path, content) => files.set(posix(join(OUT, path)), content)

function executionNote(data) {
  const notes = []
  if (data.context === 'fork') {
    notes.push(
      data.agent
        ? `Antigravity: run this skill in the \`${data.agent}\` custom agent — invoke it as a subagent, pass the scope, and report its result; if subagents are unavailable, follow the steps inline.`
        : 'Antigravity: run this skill in a fresh subagent so its reads stay out of the main context, and report its result; if subagents are unavailable, follow the steps inline.'
    )
  }
  const blocked = list(data['disallowed-tools'])
  if (blocked.includes('Edit') || blocked.includes('Write')) notes.push('Read-only: this skill never edits or creates files.')
  return notes
}

function skillFile(name, data, body) {
  const description = [data.description, data.when_to_use].filter(Boolean).join(' ')
  const notes = executionNote(data)
  const heading = /^# .*$/m.exec(body)
  let text = body.replace(/\$ARGUMENTS/g, '<the scope the user gave when invoking this skill; if none, the current change>')
  if (notes.length > 0) {
    const block = notes.map(note => `> ${note}`).join('\n>\n')
    text = heading ? text.replace(heading[0], `${heading[0]}\n\n${block}`) : `${block}\n\n${text}`
  }
  const flags = data['disable-model-invocation'] === 'true' ? 'disable-model-invocation: true\n' : ''
  return `---\nname: ${name}\ndescription: ${yamlString(description)}\n${flags}---\n${text.startsWith('\n') ? '' : '\n'}${text}`
}

function emitSkill(name, sourcePath) {
  const override = join(OVERRIDES, 'skills', name, 'SKILL.md')
  const source = parseFrontmatter(read(sourcePath)).data
  const { data, body } = parseFrontmatter(existsSync(override) ? readFileSync(override, 'utf8') : read(sourcePath))
  const text = existsSync(override) ? body : translate(body, sourcePath)
  put(`skills/${name}/SKILL.md`, skillFile(name, existsSync(override) ? { ...data, 'disable-model-invocation': source['disable-model-invocation'] } : source, text))
}

for (const name of skillNames) {
  emitSkill(name, `skills/${name}/SKILL.md`)
  for (const extra of walk(`skills/${name}`).filter(path => !path.endsWith('/SKILL.md'))) {
    put(extra, extra.endsWith('.md') ? translate(read(extra), extra) : readFileSync(join(SRC, extra)))
  }
}
for (const name of commandNames) emitSkill(name, `commands/${name}.md`)

// An Antigravity agent without `tools` gets only a small read-only default set, so a writing agent
// such as senior-engineer could not edit a file. The mapping is the one agy 1.4.0's own migration
// guide uses; Agent and Skill have no tool of their own there and are dropped (skills are read as
// files, the preface below names them).
const NATIVE_TOOLS = {
  Read: ['read_file'],
  Grep: ['read_file'],
  Glob: ['read_file'],
  Edit: ['edit_file'],
  MultiEdit: ['edit_file'],
  Write: ['write_file'],
  Bash: ['run_command', 'manage_task'],
  WebSearch: ['search_web'],
  WebFetch: ['search_web']
}
const DROPPED_TOOLS = new Set(['Agent', 'Skill'])

function nativeTools(tools, name) {
  const native = new Set()
  for (const tool of tools) {
    if (DROPPED_TOOLS.has(tool)) continue
    if (!NATIVE_TOOLS[tool]) throw new Error(`agents/${name}.md grants \`${tool}\`, which has no Antigravity tool mapping — add it to NATIVE_TOOLS or DROPPED_TOOLS`)
    for (const target of NATIVE_TOOLS[tool]) native.add(target)
  }
  return [...native]
}

for (const name of agentNames) {
  const { data, body } = parseFrontmatter(read(`agents/${name}.md`))
  const tools = list(data.tools)
  const readOnly = !tools.includes('Edit') && !tools.includes('Write')
  const preface = []
  if (readOnly) preface.push('READ-ONLY AGENT — you never edit, create or delete files. You return a written plan or findings and stop.')
  if (Array.isArray(data.skills) && data.skills.length > 0) {
    preface.push(`Your procedures are the kit skills ${data.skills.map(skill => `\`/${skill}\``).join(', ')} — open the matching one and follow it instead of improvising.`)
  }
  const instructions = `${preface.join('\n')}${preface.length > 0 ? '\n\n' : ''}${translate(body, `agents/${name}.md`).trim()}\n`
  put(`agents/${name}.md`, `---\nname: ${name}\ndescription: ${yamlString(data.description)}\nsubagent: true\nmainAgent: false\ntools: [${nativeTools(tools, name).join(', ')}]\n---\n\n${instructions}`)
}
put('agent_docs/ROUTING.md', translate(read('agents/ROUTING.md'), 'agents/ROUTING.md'))

for (const path of walk('agent_docs')) put(path, translate(read(path), path))
for (const path of walk('presets')) {
  const target = path.replace(/\/CLAUDE\.md$/, '/AGENTS.md')
  put(target, path.endsWith('.md') ? translate(read(path), path) : readFileSync(join(SRC, path)))
}

const ruleFile = (front, body) => `---\n${front.join('\n')}\n---\n\n${body.trim()}\n`
let alwaysOnBytes = 0
const ruleSummary = { alwaysOn: 0, onDemand: 0 }

// A `paths:` rule becomes `trigger: model_decision`, not `trigger: glob`: measured against agy
// 1.4.0, glob rules never entered the context in a CLI session (no form of the pattern, neither on
// reading nor on editing a matching file), while a model_decision rule is listed by description in
// every session and the model opens it before touching a file the description names. The globs
// therefore go into the description, where the model reads them.
function onDemandDescription(description, paths) {
  const topic = description.replace(/\s*Auto-loads[^.]*\.?\s*$/, '').replace(/\.?\s*$/, '')
  return `${topic}. Read this rule before reading or editing files matching: ${paths.join(', ')}`
}

for (const path of walk('rules')) {
  const { data, body } = parseFrontmatter(read(path))
  const translated = translate(body, path)
  let content
  if (Array.isArray(data.paths) && data.paths.length > 0) {
    content = ruleFile(['trigger: model_decision', `description: ${yamlString(onDemandDescription(String(data.description ?? ''), data.paths))}`], translated)
    ruleSummary.onDemand += 1
  } else {
    const description = String(data.description ?? '').split(' — ')[0]
    content = ruleFile(['trigger: always_on', ...(description ? [`description: ${yamlString(description)}`] : [])], translated)
    alwaysOnBytes += Buffer.byteLength(content)
    ruleSummary.alwaysOn += 1
  }
  if (Buffer.byteLength(content) > RULE_FILE_LIMIT) throw new Error(`${path}: ${Buffer.byteLength(content)} bytes, over Antigravity's ${RULE_FILE_LIMIT}-byte rule limit`)
  put(path, content)
}

const protocol = applyProtocolOverrides(translate(read('global-CLAUDE.md'), 'global-CLAUDE.md'), join(OVERRIDES, 'protocol'))
const protocolRule = ruleFile(['trigger: always_on', 'description: "Senior Dev Kit protocol"'], protocol)
if (Buffer.byteLength(protocolRule) > RULE_FILE_LIMIT) throw new Error(`rules/protocol.md: over Antigravity's ${RULE_FILE_LIMIT}-byte rule limit`)
alwaysOnBytes += Buffer.byteLength(protocolRule)
if (alwaysOnBytes > ALWAYS_ON_LIMIT) throw new Error(`always-on rules total ${alwaysOnBytes} bytes, past Antigravity's 20,000-token rule budget`)
put('rules/protocol.md', protocolRule)
ruleSummary.alwaysOn += 1

const settings = JSON.parse(read('settings-template.json'))
const inner = (rule, tool) => rule.slice(tool.length + 1, -1)
const byTool = (entries, tool) => entries.filter(rule => rule.startsWith(`${tool}(`)).map(rule => inner(rule, tool))
const deny = settings.permissions.deny
const ask = settings.permissions.ask ?? []
const guardData = {
  deny: { commands: [...byTool(deny, 'Bash'), ...byTool(deny, 'PowerShell')], read: byTool(deny, 'Read'), edit: byTool(deny, 'Edit') },
  ask: [...new Set([...byTool(ask, 'Bash'), ...byTool(ask, 'PowerShell')])],
}
put('hooks/guard-data.json', `${JSON.stringify(guardData, null, 2)}\n`)

// Antigravity runs a plugin's hook command from the directory holding hooks.json — the plugin
// root — so the path to the guard needs no plugin-root variable.
put(
  'hooks.json',
  `${JSON.stringify(
    { 'senior-dev-kit-guard': { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: 'node scripts/guard.mjs', timeout: 10 }] }] } },
    null,
    2
  )}\n`
)

for (const name of readdirSync(RUNTIME).sort()) put(`scripts/${name}`, readFileSync(join(RUNTIME, name), 'utf8'))
put('scripts/lib.mjs', readFileSync(SHARED_RUNTIME, 'utf8'))

const manifest = JSON.parse(read('.claude-plugin/plugin.json'))
put(
  'plugin.json',
  `${JSON.stringify(
    {
      name: manifest.name,
      displayName: manifest.displayName,
      description: 'Guard agents, auto-triggered skills and path-scoped rules that make Antigravity behave like a senior engineering team.',
      version: manifest.version,
      logo: 'assets/logo.svg',
      suggestedPrompts: ['Use /codebase-overview to map this project', 'Use /code-review on my current changes', 'Use /kit-doctor to check the Senior Dev Kit install'],
    },
    null,
    2
  )}\n`
)
put('assets/logo.svg', readFileSync(join(OVERRIDES, 'logo.svg'), 'utf8'))
// kit-setup and kit-doctor compare an installed copy against these counts, so they are written from
// the files just generated rather than typed into the override.
const countOf = pattern => [...files.keys()].filter(path => pattern.test(posix(relative(OUT, path)))).length
const contents = `Contents: ${countOf(/^skills\/[^/]+\/SKILL\.md$/)} skills, ${countOf(/^agents\/[^/]+\.md$/)} agents, ${countOf(/^rules\/[^/]+\.md$/)} rules (${ruleSummary.alwaysOn} always on), ${countOf(/^agent_docs\/[^/]+\.md$/)} reference docs in \`agent_docs/\`.`
const readme = readFileSync(join(OVERRIDES, 'README.md'), 'utf8')
if (!readme.includes('{{CONTENTS}}')) throw new Error('scripts/antigravity/overrides/README.md lost its {{CONTENTS}} line')
put('README.md', readme.replace('{{CONTENTS}}', contents))

assertAllUsed()

const LEFTOVER = /claude|haiku|sonnet|opus\b|Agent\(|subagent_type|AskUserQuestion|NotebookEdit|Skill tool|settings\.json|allowed-tools|disallowed-tools|when_to_use|\$ARGUMENTS|reload-plugins|codex/i
const ACCEPTED = /\.claude\/(TECH-DEBT|PROJECT-MEMORY|HANDOFF|codebase-overview)\.md|\.claude-plugin|CLAUDE_PLUGIN_ROOT/

const mode = process.argv[2]
if (mode === '--lint') {
  lintLeftovers(files, LEFTOVER, ACCEPTED, /\.md$/)
} else {
  writeOrCheck(files, OUT, mode, {
    label: 'antigravity/',
    fix: 'node scripts/gen-antigravity.mjs',
    summary() {
      console.log(`Wrote ${files.size} files: ${skillNames.length + commandNames.length} skills, ${agentNames.length} agents, ${ruleSummary.alwaysOn} always-on + ${ruleSummary.onDemand} on-demand rules (${alwaysOnBytes} always-on bytes).`)
      console.log(`Guard patterns: ${guardData.deny.commands.length} command, ${guardData.deny.read.length} read, ${guardData.deny.edit.length} edit denied; ${guardData.ask.length} ask.`)
      console.log(`Output: ${relative(process.cwd(), join(ROOT, OUT)) || '.'}`)
    },
  })
}
