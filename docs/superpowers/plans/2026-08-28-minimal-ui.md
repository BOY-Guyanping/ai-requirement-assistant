# Minimal UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a locally runnable React + Vite + TypeScript requirement-entry UI with placeholder-only generation behavior.

**Architecture:** A single `App` component owns the controlled input and displayed result state. A small pure `getPlaceholderResult(requirement: string): string` function defines button-result behavior and is tested with Node's built-in test runner so no testing library is added.

**Tech Stack:** React, Vite, TypeScript, plain CSS, Node built-in test runner

**Spec:** `docs/superpowers/specs/2026-08-28-minimal-ui-design.md`

## Global Constraints

- Use the official Vite React + TypeScript starter structure.
- Use plain CSS only.
- Add no Tailwind, component library, backend, API client, or unnecessary runtime dependency.
- Do not call an AI service, backend, or DeepSeek API.

---

### Task 1: Scaffold and implement the minimal UI

**Files:**
- Create/modify: `package.json`
- Create/modify: `index.html`
- Create/modify: `src/main.tsx`
- Create/modify: `src/App.tsx`
- Create/modify: `src/App.css`
- Create/modify: `src/index.css`
- Create: `src/result.ts`
- Test: `src/result.test.ts`

**Interfaces:**
- Produces: `getPlaceholderResult(requirement: string): string`
- Produces: default React component `App`

- [ ] **Step 1: Scaffold the official Vite React + TypeScript starter**

Run from `/Users/guyanping/Desktop/personWork`:

```bash
npm create vite@latest ai-requirement-assistant -- --template react-ts
cd ai-requirement-assistant
npm install
```

Preserve the existing `docs/superpowers` files when scaffolding.

- [ ] **Step 2: Write the failing placeholder-behavior test**

Create `src/result.test.ts`:

```ts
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
```

- [ ] **Step 3: Run the test and verify the expected failure**

Run:

```bash
node --experimental-strip-types --test src/result.test.ts
```

Expected: FAIL because `src/result.ts` does not exist.

- [ ] **Step 4: Implement the minimal placeholder function**

Create `src/result.ts`:

```ts
export function getPlaceholderResult(requirement: string): string {
  if (!requirement.trim()) {
    return '请先输入需求内容。'
  }

  return '已收到需求。技术方案生成功能暂未接入。'
}
```

- [ ] **Step 5: Run the behavior tests and verify they pass**

Run:

```bash
node --experimental-strip-types --test src/result.test.ts
```

Expected: 2 tests pass and 0 fail.

- [ ] **Step 6: Implement the React UI and state flow**

In `src/App.tsx`, declare:

```ts
const [requirement, setRequirement] = useState('')
const [result, setResult] = useState('尚未生成技术方案。')
```

Bind the textarea with `value={requirement}` and `onChange={(event) => setRequirement(event.target.value)}`. On button click, call `setResult(getPlaceholderResult(requirement))`. Render `result` in an accessible result region. Replace starter styling with responsive plain CSS in `src/App.css` and `src/index.css`.

- [ ] **Step 7: Verify tests and production build**

Run:

```bash
node --experimental-strip-types --test src/result.test.ts
npm run build
```

Expected: 2 tests pass, TypeScript compilation succeeds, and Vite creates `dist/`.

- [ ] **Step 8: Verify the development server starts**

Run:

```bash
npm run dev -- --host 127.0.0.1
```

Expected: Vite reports a local URL and a ready state. Stop the server after confirming startup.

- [ ] **Step 9: Inspect scope compliance**

Run:

```bash
rg -n "fetch|axios|deepseek|tailwind" src package.json
```

Expected: no API, DeepSeek, Tailwind, or Axios integration is present.
