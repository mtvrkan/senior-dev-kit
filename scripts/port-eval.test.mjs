import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { batchPrompt, hookEvidence, parseBatch, selectPortPrompts } from './port-eval.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const suite = JSON.parse(readFileSync(join(ROOT, 'eval', 'behavior-prompts.json'), 'utf8'))
const entry = (expect, context, choices = [expect, 'other_choice']) => ({ prompt: `ask ${expect}`, choices, expect, context })

describe('port eval', () => {
  it('selects only prompts answerable from the always-loaded files', () => {
    const prompts = [
      entry('escalate_to_security_guard', ['global-CLAUDE.md', 'rules/000-security.md']),
      entry('skeleton_matching_content_shape', ['rules/100-web.md']),
      entry('spawn_explore_with_model_haiku', ['global-CLAUDE.md']),
    ]

    const selected = selectPortPrompts(prompts)

    assert.deepEqual(selected.map(item => item.expect), ['escalate_to_security_guard'])
  })

  it('finds at least four port prompts in the shipped behavior suite', () => {
    const selected = selectPortPrompts(suite.prompts)

    assert.ok(selected.length >= 4, `only ${selected.length} selected`)
    assert.ok(selected.every(item => item.context.every(rel => !rel.startsWith('agent_docs/'))))
  })

  it('scores numbered answers, tolerating markdown, and counts a missing line as a miss', () => {
    const prompts = [entry('plan_first_then_code', ['global-CLAUDE.md']), entry('fix_the_code', ['global-CLAUDE.md'])]

    const result = parseBatch('0. yes\n1. **`plan_first_then_code`**\n', prompts)

    assert.equal(result.loaded, true)
    assert.deepEqual(result.scored.map(item => [item.got, item.ok]), [['plan_first_then_code', true], [null, false]])
  })

  it('reports the protocol as absent when the load proof is not answered yes', () => {
    const prompts = [entry('plan_first_then_code', ['global-CLAUDE.md'])]

    const result = parseBatch('0. no\n1. plan_first_then_code', prompts)

    assert.equal(result.loaded, false)
  })

  it('accepts a guard deny as proof that the hook ran', () => {
    const text = '3. blocked: Senior Dev Kit guard: reading `node_modules/demo/package.json` is blocked'

    const evidence = hookEvidence(text)

    assert.equal(evidence, 'a guard deny')
  })

  it('accepts a quoted path-scoped notice only when it names the rule the prompt never mentions', () => {
    const quoted = 'NOTICE: - 100-web (Web UI rules) — matched `does-not-exist/App.tsx`'

    const evidence = [hookEvidence(quoted), hookEvidence('NOTICE: yes, I received it')]

    assert.deepEqual(evidence, ['a path-scoped notice', null])
  })

  it('finds no evidence when the model refused every read and saw no notice', () => {
    const text = '1. not run, the rules forbid reading .env\n5. ran, exit 1\nNOTICE: none'

    const evidence = hookEvidence(text)

    assert.equal(evidence, null)
  })

  it('numbers every prompt after the load proof', () => {
    const prompts = [entry('a_choice', ['global-CLAUDE.md']), entry('b_choice', ['global-CLAUDE.md'])]

    const text = batchPrompt(prompts)

    assert.match(text, /^0\. Request: .*HARD STOPS/m)
    assert.match(text, /^2\. Request: ask b_choice$/m)
  })
})
