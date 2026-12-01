/**
 * Shared by the generators that port the Claude Code plugin under `claude/` to another agent
 * (`gen-codex.mjs`, `gen-antigravity.mjs`). Each port reads the same sources, re-expresses them in
 * its target's shapes and writes one output directory; this module holds the parts that do not
 * depend on the target, so a fix to frontmatter parsing or drift detection reaches every port.
 *
 * Plain ESM JavaScript for the same reason as install.mjs: it has to run on Node 18+.
 */

import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const SRC = join(ROOT, 'claude')

export const read = path => readFileSync(join(SRC, path), 'utf8')
export const posix = path => path.split(sep).join('/')
export const yamlString = value => JSON.stringify(value)
export const list = value => String(value ?? '').split(',').map(item => item.trim()).filter(Boolean)

export function walk(dir, base = SRC) {
  const found = []
  for (const name of readdirSync(join(base, dir)).sort()) {
    if (name === '.DS_Store') continue
    const path = join(dir, name)
    if (statSync(join(base, path)).isDirectory()) found.push(...walk(path, base))
    else found.push(posix(path))
  }
  return found
}

export function parseFrontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text)
  if (!match) return { data: {}, body: text }
  const data = {}
  let listKey = null
  for (const line of match[1].split('\n')) {
    if (/^\s*#/.test(line) || line.trim() === '') continue
    const item = /^\s+-\s+(.*)$/.exec(line)
    if (item && listKey) {
      data[listKey].push(unquote(item[1]))
      continue
    }
    const pair = /^([A-Za-z_-]+):\s*(.*)$/.exec(line)
    if (!pair) continue
    if (pair[2] === '') {
      listKey = pair[1]
      data[listKey] = []
    } else {
      listKey = null
      data[pair[1]] = unquote(pair[2])
    }
  }
  return { data, body: text.slice(match[0].length) }
}

function unquote(value) {
  const trimmed = value.trim()
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) return JSON.parse(trimmed)
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1).replace(/''/g, "'")
  return trimmed
}

export const sourceNames = () => ({
  skills: readdirSync(join(SRC, 'skills')).filter(name => existsSync(join(SRC, 'skills', name, 'SKILL.md'))).sort(),
  commands: readdirSync(join(SRC, 'commands')).filter(name => name.endsWith('.md')).map(name => name.slice(0, -3)).sort(),
  agents: readdirSync(join(SRC, 'agents')).filter(name => name.endsWith('.md') && name !== 'ROUTING.md').map(name => name.slice(0, -3)).sort(),
})

// Text with no mechanical translation lives in a port's patches.json. Each entry must still match
// its source: a miss means the Claude file changed underneath it, and the build fails instead of
// shipping stale wording. `assertAllUsed` catches an entry whose key never reached `apply`.
export function createPatcher(patchesFile, replacements) {
  const patches = JSON.parse(readFileSync(patchesFile, 'utf8'))
  const used = new Set()
  function translate(text, key) {
    let out = text
    for (const [pattern, replacement] of replacements) out = out.replace(pattern, replacement)
    for (const [index, patch] of (patches[key] ?? []).entries()) {
      if (patch.from !== undefined) {
        const start = out.indexOf(patch.from)
        const end = start === -1 ? -1 : out.indexOf(patch.to, start + patch.from.length)
        if (end === -1) throw new Error(`patches.json: "${key}" entry ${index} no longer matches its source:\n  ${patch.from} … ${patch.to}`)
        out = out.slice(0, start) + patch.replace + out.slice(end + patch.to.length)
      } else {
        if (!out.includes(patch.find)) throw new Error(`patches.json: "${key}" entry ${index} no longer matches its source:\n  ${patch.find}`)
        out = out.split(patch.find).join(patch.replace)
      }
      used.add(`${key}#${index}`)
    }
    return out
  }
  function assertAllUsed() {
    for (const [key, entries] of Object.entries(patches)) {
      entries.forEach((_, index) => {
        if (!used.has(`${key}#${index}`)) throw new Error(`patches.json: "${key}" entry ${index} was never applied — is the path right?`)
      })
    }
  }
  return { translate, assertAllUsed }
}

// Splices `## <heading>` sections from an overrides/protocol/ directory into the translated
// protocol, replacing the section of the same heading up to the next `## ` (or the `---` divider
// before it).
export function replaceSection(text, heading, replacement) {
  const start = text.indexOf(`## ${heading}`)
  if (start === -1) throw new Error(`protocol: section "${heading}" not found`)
  const next = text.indexOf('\n## ', start + 1)
  const divider = text.lastIndexOf('\n---\n', next === -1 ? text.length : next)
  const end = next === -1 ? text.length : divider > start ? divider : next
  return `${text.slice(0, start)}${replacement.trim()}\n${text.slice(end)}`
}

export function applyProtocolOverrides(protocol, dir) {
  let out = protocol
  for (const name of readdirSync(dir).sort()) {
    const section = readFileSync(join(dir, name), 'utf8')
    const heading = /^## (.*)$/m.exec(section)
    if (!heading) throw new Error(`overrides/protocol/${name}: no "## " heading`)
    out = replaceSection(out, heading[1].split(' — ')[0], section)
  }
  return out
}

// Lists every text line that still carries wording specific to the source agent.
export function lintLeftovers(files, leftover, accepted, extensions = /\.(md|toml|rules)$/) {
  let count = 0
  for (const [path, content] of files) {
    if (typeof content !== 'string' || !extensions.test(path)) continue
    content.split('\n').forEach((line, index) => {
      if (leftover.test(line.replace(new RegExp(accepted.source, 'g'), ''))) {
        count += 1
        console.log(`${path}:${index + 1}: ${line.trim().slice(0, 200)}`)
      }
    })
  }
  console.log(`\n${count} line(s) still carry Claude-specific wording.`)
}

// `--check` compares what would be written with the disk and fails on any difference, including
// files under `out` the generator no longer produces; the default mode writes and prunes them.
// A generated file the contributor's git ignores never reaches the published plugin, yet the drift
// check above still passes on their machine. The Codex and Antigravity presets ship as AGENTS.md, a
// name commonly listed in global excludes for private assistant notes, and 28 of them were silently
// left out this way. Tracked files are never reported, so this only fires before the first commit.
function ignoredByGit(paths) {
  const result = spawnSync('git', ['check-ignore', '--stdin'], { cwd: ROOT, input: paths.join('\n'), encoding: 'utf8' })
  if (result.error || (result.status !== 0 && result.status !== 1)) return []
  return result.stdout.split('\n').filter(Boolean)
}

export function writeOrCheck(files, out, mode, { label, fix, summary }) {
  const existing = existsSync(join(ROOT, out)) ? walk(out, ROOT) : []
  if (mode === '--check') {
    const drift = []
    for (const [path, content] of files) {
      const full = join(ROOT, path)
      if (!existsSync(full)) drift.push(`missing  ${path}`)
      else if (!readFileSync(full).equals(Buffer.from(content))) drift.push(`stale    ${path}`)
    }
    for (const path of existing) if (!files.has(path)) drift.push(`extra    ${path}`)
    for (const path of ignoredByGit([...files.keys()])) drift.push(`ignored  ${path} — git would leave it out of a commit; add a \`!${path}\`-style exception to .gitignore`)
    if (drift.length > 0) {
      console.log(`✗ ${label} is out of date with the Claude sources:\n  ${drift.join('\n  ')}\n\n  Fix: ${fix}`)
      process.exitCode = 1
    } else {
      console.log(`✓ ${label} matches the Claude sources (${files.size} files).`)
    }
    return
  }
  for (const path of existing) if (!files.has(path)) rmSync(join(ROOT, path))
  for (const [path, content] of files) {
    mkdirSync(dirname(join(ROOT, path)), { recursive: true })
    writeFileSync(join(ROOT, path), content)
  }
  summary()
}
