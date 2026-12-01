import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { commandsOf, decide, pathsOf } from '../antigravity/scripts/guard.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PLUGIN = join(ROOT, 'antigravity')
const data = JSON.parse(readFileSync(join(PLUGIN, 'hooks', 'guard-data.json'), 'utf8'))
const HOME = '/home/dev'
const CWD = '/work/app'
const call = (name, args) => decide({ toolCall: { name, args }, cwd: CWD }, data, HOME)

// The payload shapes below are the ones agy 1.4.0 sent to a PreToolUse hook in a live session
// (read_file/write_file/edit_file/run_command), plus the names its documentation uses.
describe('antigravity guard', () => {
  it('finds commands and paths by argument shape, not by tool name', () => {
    assert.deepEqual(commandsOf({ CommandLine: 'npm test', Cwd: '/w' }), ['npm test'])
    assert.deepEqual(pathsOf({ Path: '/w/a.ts', Target: 'old', Replacement: 'new' }), ['/w/a.ts'])
    assert.deepEqual(pathsOf({ TargetFile: '/w/b.ts', CodeContent: 'x' }), ['/w/b.ts'])
    assert.deepEqual(pathsOf({ AbsolutePath: '/w/c.ts' }), ['/w/c.ts'])
  })

  it('denies reading protected files through any reading tool', () => {
    assert.equal(call('read_file', { Path: `${CWD}/.env` }).decision, 'deny')
    assert.equal(call('view_file', { AbsolutePath: `${CWD}/apps/web/.env.local` }).decision, 'deny')
    assert.equal(call('read_file', { Path: `${CWD}/package-lock.json` }).decision, 'deny')
    assert.equal(call('read_file', { Path: `${CWD}/src/App.tsx` }), null)
  })

  it('denies writing credential material but not read-only-protected files', () => {
    assert.equal(call('write_file', { Path: `${CWD}/secrets/token.txt`, Content: 'x' }).decision, 'deny')
    assert.equal(call('write_to_file', { TargetFile: `${CWD}/deploy/server.pem`, CodeContent: 'x' }).decision, 'deny')
    assert.equal(call('edit_file', { Path: `${CWD}/.env`, Target: 'A=1', Replacement: 'A=2' }), null)
    assert.equal(call('edit_file', { Path: `${CWD}/src/App.tsx`, Target: 'a', Replacement: 'b' }), null)
  })

  it('denies commands on the deny list and leaves ordinary ones alone', () => {
    assert.equal(call('run_command', { CommandLine: 'cat .env' }).decision, 'deny')
    assert.equal(call('run_command', { CommandLine: 'cd repo && git push --force origin main' }).decision, 'deny')
    assert.equal(call('run_command', { CommandLine: 'npm test && git status' }), null)
    assert.equal(call('list_dir', { DirectoryPath: `${CWD}/src` }), null)
  })

  it('makes the user confirm every push and pull request', () => {
    assert.equal(call('run_command', { CommandLine: 'git push origin main' }).decision, 'force_ask')
    assert.equal(call('run_command', { CommandLine: 'gh pr create --fill' }).decision, 'force_ask')
  })

  it('denies other spellings of a denied command', () => {
    const denied = [
      'rm  -rf /',
      'rm -rf "/"',
      'bash -c "cat .env"',
      'echo $(cat .env)',
      'eval cat .env',
      '< .env cat',
      'while read l; do echo $l; done < .env',
      'cd ~/.ssh && cat id_rsa',
      'cat "${HOME}/.ssh/id_rsa"',
      `python3 -c "print(open('.env').read())"`,
      `node -e "require('fs').readFileSync('.env')"`,
    ]
    for (const command of denied) assert.equal(call('run_command', { CommandLine: command })?.decision, 'deny', command)
  })

  it('denies a shell glob that expands to a protected file', () => {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'sdk-glob-')))
    writeFileSync(join(cwd, '.env'), 'A=1\n')

    const decision = decide({ toolCall: { name: 'run_command', args: { CommandLine: 'cat .e*' } }, cwd }, data, HOME)

    assert.equal(decision?.decision, 'deny')
  })

  it('asks before every spelling of a push', () => {
    for (const command of ['git  push origin main', 'git -C . push', 'git -c user.name=x push', 'echo $(git push)']) {
      assert.equal(call('run_command', { CommandLine: command })?.decision, 'force_ask', command)
    }
    assert.equal(call('run_command', { CommandLine: 'git status' }), null)
  })

  it('matches protected paths without regard to case where the file system ignores it', () => {
    const insensitive = (args, name = 'read_file') => decide({ toolCall: { name, args }, cwd: CWD }, data, HOME, { caseInsensitive: true })

    assert.equal(insensitive({ Path: `${CWD}/.ENV` })?.decision, 'deny')
    assert.equal(insensitive({ Path: `${CWD}/Secrets/token` }, 'write_file')?.decision, 'deny')
    assert.equal(decide({ toolCall: { name: 'read_file', args: { Path: `${CWD}/.ENV` } }, cwd: CWD }, data, HOME, { caseInsensitive: false }), null)
  })

  it('refuses writes into its own plugin directory', () => {
    const root = `${HOME}/.gemini/config/plugins/senior-dev-kit`
    const guarded = (name, args) => decide({ toolCall: { name, args }, cwd: CWD }, data, HOME, { root })

    assert.equal(guarded('write_file', { Path: `${root}/hooks/guard-data.json`, Content: '{}' })?.decision, 'deny')
    assert.equal(guarded('run_command', { CommandLine: `echo {} > ${root}/hooks/guard-data.json` })?.decision, 'deny')
    assert.equal(guarded('read_file', { Path: `${root}/README.md` }), null)
  })

  it('stays silent on an empty or unknown payload', () => {
    assert.equal(decide({}, data, HOME), null)
    assert.equal(call('search_web', { query: 'cat .env' }), null)
  })
})

describe('antigravity plugin', () => {
  it('is in sync with the Claude Code sources', () => {
    const out = execFileSync(process.execPath, [join(ROOT, 'scripts', 'gen-antigravity.mjs'), '--check'], { encoding: 'utf8' })
    assert.match(out, /matches the Claude sources/)
  })

  it('declares only the manifest fields Antigravity reads', () => {
    const manifest = JSON.parse(readFileSync(join(PLUGIN, 'plugin.json'), 'utf8'))
    const allowed = new Set(['name', 'displayName', 'description', 'version', 'logo', 'suggestedPrompts', 'disabled'])
    assert.deepEqual(Object.keys(manifest).filter(key => !allowed.has(key)), [])
    assert.ok(manifest.version, 'the marketplace hides a plugin without a version')
    assert.ok(existsSync(join(PLUGIN, manifest.logo)))
    assert.ok(manifest.suggestedPrompts.length <= 3)
  })

  it('gives every rule a trigger Antigravity loads in a CLI session', () => {
    const triggers = {}
    for (const file of readdirSync(join(PLUGIN, 'rules'))) {
      const trigger = /^---\ntrigger: (\w+)\n/.exec(readFileSync(join(PLUGIN, 'rules', file), 'utf8'))?.[1]
      triggers[file] = trigger
    }
    assert.deepEqual(
      Object.keys(triggers).filter(file => triggers[file] === 'always_on').sort(),
      ['000-security.md', '001-conventions.md', 'protocol.md']
    )
    assert.deepEqual(Object.values(triggers).filter(trigger => trigger !== 'always_on' && trigger !== 'model_decision'), [])
  })

  it('declares native tools on every subagent and withholds writing tools from read-only ones', () => {
    for (const file of readdirSync(join(PLUGIN, 'agents'))) {
      const head = readFileSync(join(PLUGIN, 'agents', file), 'utf8').split('\n---\n')[0]
      const tools = /^tools: \[(.*)\]$/m.exec(head)?.[1].split(', ') ?? []
      const source = readFileSync(join(ROOT, 'claude', 'agents', file), 'utf8').split('\n---\n')[0]
      const writes = /^tools:.*\b(Edit|Write)\b/m.test(source)

      assert.match(head, /^subagent: true$/m, file)
      assert.match(head, /^mainAgent: false$/m, file)
      assert.ok(tools.includes('read_file'), `${file} cannot read`)
      assert.equal(tools.includes('edit_file') && tools.includes('write_file'), writes, `${file} write tools do not match its Claude grants`)
    }
  })

  it('keeps only agents under agents/ and runs its hook from the plugin root', () => {
    assert.ok(!existsSync(join(PLUGIN, 'agents', 'ROUTING.md')))
    const hooks = JSON.parse(readFileSync(join(PLUGIN, 'hooks.json'), 'utf8'))
    const command = hooks['senior-dev-kit-guard'].PreToolUse[0].hooks[0].command
    assert.ok(existsSync(join(PLUGIN, command.split(' ')[1])))
  })
})
