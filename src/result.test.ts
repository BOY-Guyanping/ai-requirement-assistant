import assert from 'node:assert/strict'
import test from 'node:test'
import { getRequirementError } from './result.ts'

test('asks for a requirement when the input is blank', () => {
  assert.equal(getRequirementError('   '), '请先输入需求内容。')
})

test('allows a non-empty requirement', () => {
  assert.equal(getRequirementError('设计一个登录页'), null)
})
