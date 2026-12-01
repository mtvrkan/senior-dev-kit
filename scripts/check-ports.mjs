#!/usr/bin/env node
/**
 * Installs the generated Codex and Antigravity plugins the way a user would — through each
 * agent's own CLI — into a throwaway home, and fails if either CLI refuses them or loads fewer
 * components than the sources hold.
 *
 * check-codex and check-antigravity prove the generated trees match the Claude sources; they
 * cannot prove the target accepts them. agy 1.4.0 installed the Claude plugin directly and
 * reported success while its hooks pointed at `${CLAUDE_PLUGIN_ROOT}` and every `paths:` rule
 * lost its scope, so "it installs" and "it loads what we shipped" are checked separately here:
 * `agy plugin validate --strict` for the second, an isolated install for the first.
 *
 * A machine without a CLI skips that half loudly rather than passing it: a green line must mean
 * the install was exercised. Nothing here touches the real ~/.codex or ~/.gemini.
 */

import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { ROOT, SRC, sourceNames } from './lib/port.mjs'

const names = sourceNames()
// Every source rule plus the protocol, which the generator turns into rules/protocol.md.
const EXPECTED = {
  skills: names.skills.length + names.commands.length,
  agents: names.agents.length,
  rules: readdirSync(join(SRC, 'rules')).filter(file => file.endsWith('.md')).length + 1,
}
const WINDOWS = process.platform === 'win32'

// On Windows both CLIs are `.cmd` shims, which Node only starts through a shell; the arguments are
// quoted for it because ROOT can contain spaces.
function run(command, args, env = {}) {
  const result = WINDOWS
    ? spawnSync(command, args.map(arg => `"${arg}"`), { encoding: 'utf8', env: { ...process.env, ...env }, timeout: 120000, shell: true })
    : spawnSync(command, args, { encoding: 'utf8', env: { ...process.env, ...env }, timeout: 120000 })
  const out = `${result.stdout ?? ''}${result.stderr ?? ''}`
  const missing = result.error?.code === 'ENOENT' || (WINDOWS && result.status !== 0 && /is not recognized/i.test(out))
  return { ok: result.status === 0, out, missing }
}

// agy finds its config under the user's home, which Windows reads from USERPROFILE, not HOME.
const homeEnv = home => ({ HOME: home, USERPROFILE: home })

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function withTempHome(label, body) {
  const home = mkdtempSync(join(tmpdir(), `sdk-${label}-`))
  try {
    return body(home)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

function checkCodex() {
  if (run('codex', ['--version']).missing) return { skipped: 'codex CLI not on PATH' }
  return withTempHome('codex', home => {
    const env = { CODEX_HOME: home }
    const added = run('codex', ['plugin', 'marketplace', 'add', ROOT], env)
    if (!added.ok) return { error: `marketplace add failed:\n${added.out}` }
    const installed = run('codex', ['plugin', 'add', 'senior-dev-kit@senior-dev-kit'], env)
    if (!installed.ok) return { error: `plugin add failed:\n${installed.out}` }
    const listed = run('codex', ['plugin', 'list'], env)
    if (!/senior-dev-kit@senior-dev-kit\s+installed, enabled/.test(listed.out)) return { error: `not listed as installed and enabled:\n${listed.out}` }
    return { ok: 'marketplace add + plugin add into an isolated CODEX_HOME' }
  })
}

function checkAntigravity() {
  if (run('agy', ['--version']).missing) return { skipped: 'agy CLI not on PATH' }
  const plugin = join(ROOT, 'antigravity')
  const validated = run('agy', ['plugin', 'validate', plugin, '--strict', '--json'])
  let report
  try {
    report = JSON.parse(validated.out.slice(validated.out.indexOf('{'), validated.out.lastIndexOf('}') + 1))
  } catch {
    return { error: `plugin validate printed no report:\n${validated.out}` }
  }
  const problems = report.findings.filter(finding => finding.severity !== 'note')
  if (problems.length > 0) return { error: `plugin validate --strict:\n${problems.map(finding => `  ${finding.severity} ${finding.file}: ${finding.message}`).join('\n')}` }
  for (const [kind, count] of Object.entries(EXPECTED)) {
    if (report.components[kind] !== count) return { error: `plugin validate counted ${report.components[kind]} ${kind}, the sources hold ${count}` }
  }
  if (report.components.hooks !== 1) return { error: `plugin validate found ${report.components.hooks} hooks files, expected 1` }
  return withTempHome('agy', home => {
    const installed = run('agy', ['plugin', 'install', plugin], homeEnv(home))
    if (!installed.ok) return { error: `plugin install failed:\n${installed.out}` }
    const listed = run('agy', ['plugin', 'list', '--json'], homeEnv(home))
    const entries = parseJson(listed.out)
    if (!Array.isArray(entries)) return { error: `plugin list printed no JSON:\n${listed.out}` }
    const entry = entries.find(item => item.name === 'senior-dev-kit')
    if (!entry?.enabled) return { error: `not listed as enabled after install:\n${listed.out}` }
    if (entry.skills.length !== EXPECTED.skills) return { error: `installed copy loads ${entry.skills.length} skills, the sources hold ${EXPECTED.skills}` }
    return { ok: `validate --strict clean (${EXPECTED.skills} skills, ${EXPECTED.agents} agents, ${EXPECTED.rules} rules, 1 hooks file) + install into an isolated HOME` }
  })
}

let failed = false
for (const [name, check] of [['codex', checkCodex], ['antigravity', checkAntigravity]]) {
  const result = check()
  if (result.error) {
    failed = true
    console.log(`✗ ${name}: ${result.error}`)
  } else if (result.skipped) {
    console.log(`⚠ ${name}: SKIPPED — ${result.skipped}; the generated plugin was not installed anywhere`)
  } else {
    console.log(`✓ ${name}: ${result.ok}`)
  }
}
process.exitCode = failed ? 1 : 0
