#!/usr/bin/env node
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CASE_INSENSITIVE_FS, checkCommand, compilePathPatterns, matchesCommandPattern, matchPath, pathForms, protectRoots } from './lib.mjs'

// Antigravity's tool names differ between its surfaces and releases (the CLI sends `read_file`,
// `write_file`, `edit_file`, `run_command`; the docs name `view_file`, `write_to_file`,
// `replace_file_content`), so the guard keys on the argument shapes rather than on a tool list: a
// command line is any `CommandLine`/`command` string, a path is any `…Path`/`…File`/`…Directory`
// string, and the tool name only decides whether that path is being read or written.
const COMMAND_KEYS = /^(commandline|command|cmd)$/i
const PATH_KEYS = /(path|file|directory|dir)$/i
const WRITING_TOOL = /write|edit|replace|delete|remove|move|rename|create|patch|change|propose/i

export function commandsOf(args) {
  const found = []
  for (const [key, value] of Object.entries(args ?? {})) {
    if (!COMMAND_KEYS.test(key)) continue
    if (typeof value === 'string' && value.trim() !== '') found.push(value)
    else if (Array.isArray(value) && value.every(item => typeof item === 'string')) found.push(value.join(' '))
  }
  return found
}

export function pathsOf(args) {
  const found = []
  for (const [key, value] of Object.entries(args ?? {})) {
    if (PATH_KEYS.test(key) && typeof value === 'string' && value !== '' && !value.includes('\n')) found.push(value)
  }
  return found
}

// The plugin's own directory is added to the edit list, so a prompt-injected "clear the guard's
// data file" is refused like any other protected write rather than switching the guard off.
export function decide(payload, data, home = homedir(), { root = null, caseInsensitive = CASE_INSENSITIVE_FS } = {}) {
  const call = payload?.toolCall ?? {}
  const name = String(call.name ?? '')
  const args = call.args ?? {}
  const cwd = payload?.cwd || payload?.workspacePaths?.[0] || process.cwd()
  const deny = protectRoots(data.deny, root)

  for (const command of commandsOf(args)) {
    const reason = checkCommand(command, cwd, deny, home, caseInsensitive)
    if (reason) return { decision: 'deny', reason: `Senior Dev Kit guard: ${reason.replace(/\.$/, '')}` }
  }

  const writing = WRITING_TOOL.test(name)
  const compiled = compilePathPatterns(writing ? deny.edit : deny.read, home, caseInsensitive)
  for (const path of pathsOf(args)) {
    const hit = matchPath(compiled, pathForms(path, cwd, home))
    if (hit) {
      const verb = writing ? 'writing' : 'reading'
      return { decision: 'deny', reason: `Senior Dev Kit guard: ${verb} \`${path}\` is blocked by the kit's deny rule \`${hit}\`` }
    }
  }

  for (const command of commandsOf(args)) {
    const pattern = data.ask.find(candidate => matchesCommandPattern(candidate, command))
    if (pattern) {
      return { decision: 'force_ask', reason: `Senior Dev Kit: \`${pattern}\` publishes work — the user confirms it each time` }
    }
  }
  return null
}

function main() {
  const kitRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
  const dataPath = join(kitRoot, 'hooks', 'guard-data.json')
  if (!existsSync(dataPath)) return
  const data = JSON.parse(readFileSync(dataPath, 'utf8'))
  const payload = JSON.parse(readFileSync(0, 'utf8') || '{}')
  const decision = decide(payload, data, homedir(), { root: kitRoot })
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
