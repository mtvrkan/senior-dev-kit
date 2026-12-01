#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  checkCommand,
  checkPatch,
  compilePathPatterns,
  matchPath,
  patchPaths,
  pathForms,
  pathTokens,
  protectRoots,
  splitSegments,
  tokenize,
} from './lib.mjs'

export { checkCommand, checkPatch }

const SHELL_TOOLS = new Set(['bash', 'shell', 'exec_command', 'local_shell', 'unified_exec', 'powershell'])
const PATCH_TOOLS = new Set(['apply_patch', 'edit', 'write'])

function deny(reason) {
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `Senior Dev Kit guard: ${reason.replace(/\.$/, "")}`,
    },
  }
}

export function candidatePaths(toolName, command) {
  if (PATCH_TOOLS.has(toolName)) return patchPaths(command)
  const found = []
  for (const segment of splitSegments(command)) {
    for (const token of pathTokens(tokenize(segment)).slice(1)) {
      if (/[./]/.test(token) && !/^[a-z]+:\/\//i.test(token)) found.push(token)
    }
  }
  return found
}

export function matchingRules(paths, cwd, rules, home = homedir()) {
  const hits = []
  for (const rule of rules) {
    const compiled = compilePathPatterns(rule.paths, home)
    const path = paths.find(candidate => matchPath(compiled, pathForms(candidate, cwd, home)) !== null)
    if (path !== undefined) hits.push({ rule, path })
  }
  return hits
}

function statePath(sessionId) {
  const dir = join(tmpdir(), 'senior-dev-kit-codex')
  mkdirSync(dir, { recursive: true })
  return join(dir, `${String(sessionId || 'session').replace(/[^A-Za-z0-9_-]/g, '_')}.json`)
}

function loadState(path) {
  try {
    return new Set(JSON.parse(readFileSync(path, 'utf8')))
  } catch {
    return new Set()
  }
}

export function decide(payload, data, kitRoot, home = homedir()) {
  const toolName = String(payload?.tool_name ?? '').toLowerCase()
  const input = payload?.tool_input ?? {}
  const command = typeof input.command === 'string' ? input.command : Array.isArray(input.command) ? input.command.join(' ') : ''
  if (command === '') return null
  const cwd = payload?.cwd || process.cwd()
  const isPatch = PATCH_TOOLS.has(toolName)
  if (!isPatch && !SHELL_TOOLS.has(toolName)) return null

  const denied = protectRoots(data.deny, kitRoot)
  const reason = isPatch ? checkPatch(command, cwd, denied, home) : checkCommand(command, cwd, denied, home)
  if (reason) return deny(reason)

  const hits = matchingRules(candidatePaths(toolName, command), cwd, data.rules, home)
  if (hits.length === 0) return null
  const file = statePath(payload?.session_id)
  const seen = loadState(file)
  const fresh = hits.filter(hit => !seen.has(hit.rule.id))
  if (fresh.length === 0) return null
  for (const hit of fresh) seen.add(hit.rule.id)
  try {
    writeFileSync(file, JSON.stringify([...seen]))
  } catch {
    return null
  }
  const lines = fresh.map(
    hit => `- ${hit.rule.id} (${hit.rule.description}) — matched \`${hit.path}\` → read ${join(kitRoot, 'rules', hit.rule.file)}`
  )
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      additionalContext:
        'Senior Dev Kit path-scoped rules now apply. Read each file below once, now, before the next edit, ' +
        'follow it for every file of that kind for the rest of the session, and re-check the change you just made against it:\n' +
        lines.join('\n'),
    },
  }
}

function main() {
  const kitRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
  const dataPath = join(kitRoot, 'hooks', 'guard-data.json')
  if (!existsSync(dataPath)) return
  const data = JSON.parse(readFileSync(dataPath, 'utf8'))
  const payload = JSON.parse(readFileSync(0, 'utf8') || '{}')
  const decision = decide(payload, data, kitRoot)
  if (decision) process.stdout.write(JSON.stringify(decision))
}

function invokedDirectly() {
  if (!process.argv[1]) return false
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])
  } catch {
    return false
  }
}

if (invokedDirectly()) {
  try {
    main()
  } catch {
    process.exitCode = 0
  }
}
