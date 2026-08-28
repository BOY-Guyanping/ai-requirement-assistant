import assert from 'node:assert/strict'
import test from 'node:test'
import { getPlaceholderResult } from './result.ts'

test('asks for a requirement when the input is blank', () => {
  assert.equal(getPlaceholderResult('   '), '请先输入需求内容。')
})

test('returns a local placeholder when a requirement is present', () => {
  assert.equal(
    getPlaceholderResult('设计一个登录页'),
    '已收到需求。技术方案生成功能暂未接入。',
  )
})
