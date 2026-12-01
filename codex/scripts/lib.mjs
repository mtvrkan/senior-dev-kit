import { readdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

export const CASE_INSENSITIVE_FS = process.platform === 'darwin' || process.platform === 'win32'

export function globToRegExp(glob, caseInsensitive = false) {
  let out = ''
  let depth = 0
  for (let i = 0; i < glob.length; i += 1) {
    const ch = glob[i]
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        i += 1
        if (glob[i + 1] === '/') {
          i += 1
          out += '(?:.*/)?'
        } else {
          out += '.*'
        }
      } else {
        out += '[^/]*'
      }
    } else if (ch === '?') {
      out += '[^/]'
    } else if (ch === '{') {
      depth += 1
      out += '(?:'
    } else if (ch === '}' && depth > 0) {
      depth -= 1
      out += ')'
    } else if (ch === ',' && depth > 0) {
      out += '|'
    } else {
      out += ch.replace(/[.+^$()|[\]\\{}]/g, '\\$&')
    }
  }
  return new RegExp(`^${out}$`, caseInsensitive ? 'i' : '')
}

export function commandPatternToRegExp(pattern) {
  const body = pattern
    .split('*')
    .map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[\\s\\S]*')
  return new RegExp(`^${body}$`)
}

function toPosix(path) {
  return sep === '\\' ? path.replace(/\\/g, '/') : path
}

export function expandHome(token, home = homedir()) {
  const match = /^(~|\$HOME|\$\{HOME\})(\/.*)?$/.exec(token)
  return match ? `${home}${match[2] ?? ''}` : token
}

export function pathForms(token, cwd, home = homedir()) {
  const expanded = expandHome(token, home)
  const absolute = toPosix(isAbsolute(expanded) ? resolve(expanded) : resolve(cwd, expanded))
  const rel = toPosix(relative(cwd, absolute))
  const inside = rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
  return { absolute, relative: inside ? rel : absolute.replace(/^\/+/, '') }
}

export function compilePathPatterns(patterns, home = homedir(), caseInsensitive = CASE_INSENSITIVE_FS) {
  return patterns.map(pattern => {
    if (pattern.startsWith('~/')) {
      return { pattern, home: true, regex: globToRegExp(`${toPosix(home)}/${pattern.slice(2)}`, caseInsensitive) }
    }
    if (pattern.startsWith('/') || /^[A-Za-z]:\//.test(pattern)) return { pattern, home: true, regex: globToRegExp(pattern, caseInsensitive) }
    return { pattern, home: false, regex: globToRegExp(pattern.replace(/^\.\//, ''), caseInsensitive) }
  })
}

export function matchPath(compiled, forms) {
  for (const entry of compiled) {
    if (entry.regex.test(entry.home ? forms.absolute : forms.relative)) return entry.pattern
  }
  return null
}

export function splitSegments(command) {
  return command
    .split(/\n|&&|\|\||;|\|/)
    .map(part => part.trim())
    .filter(part => part !== '')
}

export function tokenize(segment) {
  const tokens = []
  const pattern = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g
  let match = pattern.exec(segment)
  while (match !== null) {
    tokens.push(match[1] ?? match[2] ?? match[3])
    match = pattern.exec(segment)
  }
  return tokens
}

const WRAPPERS = new Set(['sudo', 'command', 'env', 'nohup', 'time', 'exec', 'builtin'])

export function verbOf(tokens) {
  let index = 0
  while (index < tokens.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[index]) || WRAPPERS.has(tokens[index]))) {
    index += 1
  }
  const verb = tokens[index] ?? ''
  return { verb: verb.split('/').pop().toLowerCase(), rest: tokens.slice(index + 1) }
}

export const READ_VERBS = new Set([
  'cat', 'bat', 'head', 'tail', 'less', 'more', 'nl', 'tac', 'sed', 'awk', 'gawk', 'grep', 'egrep', 'fgrep',
  'rg', 'ag', 'strings', 'xxd', 'od', 'hexdump', 'cut', 'sort', 'uniq', 'jq', 'yq', 'base64', 'open', 'cp',
  'mv', 'scp', 'rsync', 'tar', 'zip', 'source', '.', 'view', 'vi', 'vim', 'nano', 'diff', 'cmp', 'paste',
  'get-content', 'gc', 'type', 'select-string', 'copy-item', 'move-item',
])

export const WRITE_VERBS = new Set(['tee', 'truncate', 'set-content', 'add-content', 'out-file'])

const INTERPRETERS = new Set(['python', 'python3', 'python2', 'node', 'nodejs', 'deno', 'bun', 'ruby', 'perl', 'php', 'osascript'])
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'pwsh', 'powershell'])
const CODE_FLAGS = /^(-c|-e|-p|-r|--eval|--print|--command|-command)$/i
const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env'])

function inlineCode(rest) {
  const code = []
  for (let i = 0; i < rest.length - 1; i += 1) if (CODE_FLAGS.test(rest[i])) code.push(rest[i + 1])
  return code
}

function substitutions(command) {
  const found = []
  for (const match of command.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) found.push(match[1] ?? match[2])
  return found
}

// A deny pattern is written for the plain spelling of a command, and a shell accepts many
// spellings of the same one: extra spaces, quotes around a word, `git -C dir push`, the command
// wrapped in `bash -c`, `eval` or `$(…)`. Each spelling is reduced to the canonical one —
// unquoted tokens, single spaces, wrappers and git's global options dropped — and every
// pattern is tried against all of them, so one normalisation closes the whole class rather
// than one pattern per spelling.
export function commandForms(command, depth = 0) {
  const forms = new Set([command, command.replace(/["']/g, '').replace(/\s+/g, ' ').trim()])
  if (depth > 3) return [...forms]
  for (const inner of substitutions(command)) for (const form of commandForms(inner, depth + 1)) forms.add(form)
  for (const segment of splitSegments(command)) {
    const tokens = tokenize(segment)
    const { verb, rest } = verbOf(tokens)
    let args = rest
    if (verb === 'git') {
      let index = 0
      while (index < rest.length && rest[index].startsWith('-')) index += GIT_OPTIONS_WITH_VALUE.has(rest[index]) ? 2 : 1
      args = rest.slice(index)
    }
    forms.add([verb, ...args].join(' ').replace(/\s+/g, ' ').trim())
    if (SHELLS.has(verb)) for (const code of inlineCode(rest)) for (const form of commandForms(code, depth + 1)) forms.add(form)
    if (verb === 'eval') for (const form of commandForms(rest.join(' '), depth + 1)) forms.add(form)
  }
  return [...forms]
}

export function matchesCommandPattern(pattern, command) {
  const regex = commandPatternToRegExp(pattern)
  return commandForms(command).some(form => regex.test(form))
}

function expandGlob(token, cwd, home) {
  if (!/[*?[]/.test(token)) return [token]
  const expanded = expandHome(token, home)
  const absolute = isAbsolute(expanded) ? expanded : resolve(cwd, expanded)
  const dir = dirname(absolute)
  if (/[*?[]/.test(dir)) return [token]
  const regex = globToRegExp(absolute.slice(dir.length + 1).replace(/\[[^\]]*\]/g, '?'))
  try {
    const hits = readdirSync(dir).filter(name => regex.test(name)).map(name => join(dir, name))
    return hits.length > 0 ? [token, ...hits] : [token]
  } catch {
    return [token]
  }
}

function inputRedirectTargets(tokens) {
  const targets = []
  for (let i = 0; i < tokens.length; i += 1) {
    const inline = /^\d?<([^<&].*)$/.exec(tokens[i])
    if (inline) targets.push(inline[1])
    else if (/^\d?<$/.test(tokens[i]) && tokens[i + 1]) targets.push(tokens[i + 1])
  }
  return targets
}

function quotedLiterals(code) {
  return [...code.matchAll(/["'`]([^"'`\s]+)["'`]/g)].map(match => match[1])
}

// A guard whose own data file can be rewritten can be switched off by the first prompt injection
// that asks for it, so the plugin directory — as given and as resolved, since macOS reaches /tmp
// through /private/tmp — joins the list of paths no tool may write.
export function protectRoots(deny, roots) {
  const dirs = new Set()
  for (const root of [roots].flat().filter(Boolean)) {
    dirs.add(root)
    try {
      dirs.add(realpathSync(root))
    } catch {
      continue
    }
  }
  const patterns = [...dirs].map(dir => `${toPosix(dir).replace(/\/$/, '')}/**`)
  return patterns.length > 0 ? { ...deny, edit: [...deny.edit, ...patterns] } : deny
}

export function pathTokens(tokens) {
  return tokens.filter(token => token !== '' && !token.startsWith('-') && !/^[<>|&]+$/.test(token))
}

export function redirectTargets(tokens) {
  const targets = []
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    const inline = /^\d?>>?(.+)$/.exec(token)
    if (inline && !inline[1].startsWith('&')) targets.push(inline[1])
    else if (/^\d?>>?$/.test(token) && tokens[i + 1]) targets.push(tokens[i + 1])
  }
  return targets
}

export function patchPaths(patch) {
  const paths = []
  for (const line of patch.split('\n')) {
    const match = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/.exec(line.trimEnd())
    if (match) paths.push(match[1].trim())
  }
  return paths
}

// After a `cd` the token resolves against the directory it moved to, but the project-relative
// patterns (`./**/node_modules/**`) are anchored at the session's directory, so the relative form
// is taken from there; `cd node_modules/x && cat package.json` otherwise matched nothing.
function projectForms(token, here, cwd, home) {
  return pathForms(pathForms(token, here, home).absolute, cwd, home)
}

export function checkCommand(command, cwd, data, home = homedir(), caseInsensitive = CASE_INSENSITIVE_FS) {
  const forms = commandForms(command)
  for (const pattern of data.commands) {
    const regex = commandPatternToRegExp(pattern)
    if (forms.some(form => regex.test(form))) {
      return `this command matches the kit's deny rule \`${pattern}\`. Do not retry it in another form; tell the user what you wanted to do and why.`
    }
  }
  const read = compilePathPatterns(data.read, home, caseInsensitive)
  const edit = compilePathPatterns(data.edit, home, caseInsensitive)
  const nested = [...substitutions(command)]
  let here = cwd
  for (const segment of splitSegments(command)) {
    const tokens = tokenize(segment)
    const { verb, rest } = verbOf(tokens)
    if (verb === 'cd' || verb === 'pushd') {
      here = pathForms(pathTokens(rest)[0] ?? '~', here, home).absolute
      continue
    }
    const reads = inputRedirectTargets(tokens)
    if (READ_VERBS.has(verb)) reads.push(...pathTokens(rest))
    if (INTERPRETERS.has(verb)) for (const code of inlineCode(rest)) reads.push(...quotedLiterals(code))
    if (SHELLS.has(verb)) nested.push(...inlineCode(rest))
    if (verb === 'eval') nested.push(rest.join(' '))
    for (const token of reads) {
      for (const candidate of expandGlob(token, here, home)) {
        const hit = matchPath(read, projectForms(candidate, here, cwd, home))
        if (hit) return `reading \`${token}\` is blocked by the kit's deny rule \`${hit}\` (credentials, lockfiles and build output are never read).`
      }
    }
    const writes = redirectTargets(tokens)
    if (WRITE_VERBS.has(verb)) writes.push(...pathTokens(rest))
    for (const token of writes) {
      for (const candidate of expandGlob(token, here, home)) {
        const hit = matchPath(edit, projectForms(candidate, here, cwd, home))
        if (hit) return `writing \`${token}\` is blocked by the kit's deny rule \`${hit}\`.`
      }
    }
  }
  for (const inner of nested) {
    const reason = checkCommand(inner, here, data, home, caseInsensitive)
    if (reason) return reason
  }
  return null
}

export function checkPatch(patch, cwd, data, home = homedir(), caseInsensitive = CASE_INSENSITIVE_FS) {
  const edit = compilePathPatterns(data.edit, home, caseInsensitive)
  for (const path of patchPaths(patch)) {
    const hit = matchPath(edit, pathForms(path, cwd, home))
    if (hit) return `editing \`${path}\` is blocked by the kit's deny rule \`${hit}\`.`
  }
  return null
}
