# DeepSeek Generation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the existing React requirement form to a private Express endpoint that calls DeepSeek and displays the generated Chinese technical solution.

**Architecture:** A small Express application owns validation, environment access, and the DeepSeek request. The React client calls the same-origin `/api/generate` route through a Vite development proxy; testable client and server functions are separated from process startup and React rendering.

**Tech Stack:** React 19, Vite 8, TypeScript 6, Express, dotenv, Node.js native `fetch`, Node.js test runner, tsx, concurrently

**Spec:** `docs/superpowers/specs/2026-08-31-deepseek-generation-design.md`

## Global Constraints

- DeepSeek API Key stays in server-only `DEEPSEEK_API_KEY`; never use a `VITE_` key.
- DeepSeek endpoint is `https://api.deepseek.com/chat/completions` and model is `deepseek-chat`.
- Client cannot override the model, upstream URL, or system prompt.
- Error responses never expose the API Key, authorization header, or raw DeepSeek error body.
- This iteration excludes authentication, history, streaming, database, rate limiting, and production deployment configuration.

---

## File Structure

- `server/deepseek.ts`: builds the fixed DeepSeek request, performs the injected fetch, and extracts generated text.
- `server/app.ts`: creates the Express application, validates input, maps service failures to safe HTTP responses.
- `server/index.ts`: loads `.env` and starts the server; contains no request behavior.
- `server/deepseek.test.ts`: unit tests for upstream request construction and response parsing.
- `server/app.test.ts`: HTTP contract tests using a real ephemeral Express listener and an injected generator.
- `src/generate.ts`: browser request adapter and safe response parsing.
- `src/generate.test.ts`: unit tests for the browser adapter.
- `src/result.ts`: retains only the synchronous blank-input message helper.
- `src/App.tsx`: owns requirement, loading, and result UI state.
- `src/App.css`: loading/disabled states and multiline result presentation.
- `vite.config.ts`: `/api` development proxy.
- `package.json`, `package-lock.json`: dependencies and dev/test scripts.
- `.gitignore`, `.env.example`: secret handling.
- `README.md`: setup, scripts, and API usage.

### Task 1: DeepSeek client

**Files:**
- Create: `server/deepseek.test.ts`
- Create: `server/deepseek.ts`
- Modify: `package.json`
- Modify: `package-lock.json`

**Interfaces:**
- Consumes: `DEEPSEEK_API_KEY` supplied later by `server/app.ts`.
- Produces: `generateTechnicalSolution(requirement: string, options: { apiKey: string; fetchImpl?: typeof fetch }): Promise<string>` and `DeepSeekError` with kinds `upstream` and `invalid-response`.

- [ ] **Step 1: Install the test runtime and add the initial test script**

Run:

```bash
npm install --save-dev tsx
npm pkg set scripts.test="node --import tsx --test 'src/**/*.test.ts' 'server/**/*.test.ts'"
```

Expected: `tsx` appears in `devDependencies` and `npm test` can discover TypeScript tests.

- [ ] **Step 2: Write failing DeepSeek client tests**

Create `server/deepseek.test.ts` with separate tests that inject a recording `fetchImpl` and assert:

```ts
const result = await generateTechnicalSolution('设计登录系统', {
  apiKey: 'server-secret',
  fetchImpl,
})

assert.equal(result, '生成结果')
assert.equal(recordedUrl, 'https://api.deepseek.com/chat/completions')
assert.equal(recordedInit?.headers?.Authorization, 'Bearer server-secret')
assert.equal(JSON.parse(String(recordedInit?.body)).model, 'deepseek-chat')
assert.deepEqual(JSON.parse(String(recordedInit?.body)).messages.at(-1), {
  role: 'user',
  content: '设计登录系统',
})
```

Add one test where `fetchImpl` returns status `429` with a body containing `server-secret`; expect rejection with `DeepSeekError.kind === 'upstream'` and assert the thrown message contains neither the body nor the secret. Add another test returning `{ choices: [] }`; expect `kind === 'invalid-response'`.

- [ ] **Step 3: Run the tests and verify RED**

Run: `npm test -- server/deepseek.test.ts`

Expected: FAIL because `server/deepseek.ts` does not exist.

- [ ] **Step 4: Implement the minimal DeepSeek client**

Create `server/deepseek.ts` with:

```ts
const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'

export class DeepSeekError extends Error {
  constructor(public readonly kind: 'upstream' | 'invalid-response') {
    super(kind === 'upstream' ? 'DeepSeek request failed' : 'DeepSeek returned an invalid response')
  }
}

export async function generateTechnicalSolution(
  requirement: string,
  options: { apiKey: string; fetchImpl?: typeof fetch },
): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch
  let response: Response

  try {
    response = await fetchImpl(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: '你是一名资深软件架构师。请根据需求输出结构清晰、可执行的中文技术方案，包括目标、架构、模块、数据流、风险和实施步骤。',
          },
          { role: 'user', content: requirement },
        ],
      }),
    })
  } catch {
    throw new DeepSeekError('upstream')
  }

  if (!response.ok) throw new DeepSeekError('upstream')

  const payload: unknown = await response.json().catch(() => null)
  const content = readAssistantContent(payload)
  if (!content) throw new DeepSeekError('invalid-response')
  return content
}
```

Implement private `readAssistantContent(payload: unknown): string | null` with type guards that accept only a non-empty `choices[0].message.content` string.

- [ ] **Step 5: Run the DeepSeek tests and verify GREEN**

Run: `npm test -- server/deepseek.test.ts`

Expected: all DeepSeek client tests PASS with no real network request.

- [ ] **Step 6: Commit the DeepSeek client**

```bash
git add package.json package-lock.json server/deepseek.ts server/deepseek.test.ts
git commit -m "feat: add tested DeepSeek client"
```

### Task 2: Express API

**Files:**
- Create: `server/app.test.ts`
- Create: `server/app.ts`
- Create: `server/index.ts`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `.gitignore`
- Create: `.env.example`

**Interfaces:**
- Consumes: `generateTechnicalSolution(requirement, { apiKey })` from Task 1.
- Produces: `createApp(options?: { apiKey?: string; generate?: (requirement: string) => Promise<string> }): Express` and process entrypoint `server/index.ts` listening on `PORT` or `3001`.

- [ ] **Step 1: Install server dependencies**

Run:

```bash
npm install express dotenv
npm install --save-dev @types/express
```

Expected: Express and dotenv are runtime dependencies; Express types are a development dependency.

- [ ] **Step 2: Write failing HTTP contract tests**

Create `server/app.test.ts`. Start `createApp()` on port `0` in a test helper and use native `fetch` against the assigned port. Cover these independent cases:

```ts
const response = await postJson({ requirement: '   ' })
assert.equal(response.status, 400)
assert.deepEqual(await response.json(), { error: '请提供有效的需求内容。' })
assert.equal(generateCalls, 0)
```

```ts
const response = await postJson({ requirement: '  设计登录系统  ' })
assert.equal(response.status, 200)
assert.deepEqual(await response.json(), { result: '技术方案' })
assert.deepEqual(requirements, ['设计登录系统'])
```

Also cover missing API Key (`500`, `{ error: '服务端尚未配置 DeepSeek API Key。' }`), injected generator throwing `new DeepSeekError('upstream')` (`502`, generic upstream message), and `new DeepSeekError('invalid-response')` (`500`, generic invalid-response message). Assert no error JSON contains a supplied sentinel secret.

- [ ] **Step 3: Run the API tests and verify RED**

Run: `npm test -- server/app.test.ts`

Expected: FAIL because `server/app.ts` does not exist.

- [ ] **Step 4: Implement the minimal Express app and entrypoint**

Create `server/app.ts` with JSON middleware and `POST /api/generate`. Validate `typeof requirement === 'string' && requirement.trim()`, check for an API key before invoking the default generator, trim the requirement, and map only known `DeepSeekError` kinds to the statuses/messages specified by the tests. Map unexpected errors to `{ error: '生成技术方案时发生内部错误。' }` with status `500`.

Create `server/index.ts`:

```ts
import 'dotenv/config'
import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 3001)
createApp({ apiKey: process.env.DEEPSEEK_API_KEY }).listen(port, () => {
  console.log(`API server listening on http://localhost:${port}`)
})
```

Add `server/**/*.ts` to `tsconfig.node.json`. Add scripts `dev:server: "tsx watch server/index.ts"` and `start:server: "tsx server/index.ts"`.

- [ ] **Step 5: Protect the environment file**

Append to `.gitignore`:

```gitignore
.env
.env.*
!.env.example
```

Create `.env.example`:

```ini
DEEPSEEK_API_KEY=replace_with_your_deepseek_api_key
PORT=3001
```

- [ ] **Step 6: Run API tests and build; verify GREEN**

Run:

```bash
npm test -- server/app.test.ts
npm run build
```

Expected: API contract tests PASS and TypeScript/Vite build exits `0`.

- [ ] **Step 7: Commit the API**

```bash
git add package.json package-lock.json tsconfig.node.json .gitignore .env.example server/app.ts server/app.test.ts server/index.ts
git commit -m "feat: add DeepSeek generation API"
```

### Task 3: React API integration

**Files:**
- Create: `src/generate.test.ts`
- Create: `src/generate.ts`
- Modify: `src/result.ts`
- Modify: `src/result.test.ts`
- Modify: `src/App.tsx`
- Modify: `src/App.css`

**Interfaces:**
- Consumes: `POST /api/generate` returning `{ result: string }` or `{ error: string }`.
- Produces: `requestTechnicalSolution(requirement: string, fetchImpl?: typeof fetch): Promise<string>` used by `App`.

- [ ] **Step 1: Write failing browser adapter tests**

Create `src/generate.test.ts` with injected fetch implementations. Assert the successful call uses `/api/generate`, POST, JSON content type, and `{ requirement }`, then returns the result string. Add separate tests for a safe server error response and for malformed/network responses:

```ts
await assert.rejects(
  requestTechnicalSolution('需求', fetchReturning(502, { error: 'AI 服务暂时不可用，请稍后重试。' })),
  { message: 'AI 服务暂时不可用，请稍后重试。' },
)
```

Malformed JSON, missing `result`, and rejected fetch must reject with `生成失败，请稍后重试。`.

- [ ] **Step 2: Run browser adapter tests and verify RED**

Run: `npm test -- src/generate.test.ts`

Expected: FAIL because `src/generate.ts` does not exist.

- [ ] **Step 3: Implement the browser adapter**

Create `src/generate.ts` with:

```ts
export async function requestTechnicalSolution(
  requirement: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  let response: Response
  try {
    response = await fetchImpl('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requirement }),
    })
  } catch {
    throw new Error('生成失败，请稍后重试。')
  }

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new Error(readError(payload) ?? '生成失败，请稍后重试。')
  const result = readResult(payload)
  if (!result) throw new Error('生成失败，请稍后重试。')
  return result
}
```

Implement `readError` and `readResult` as private type guards. The shown control flow converts network and JSON parsing failures to the generic message while preserving a safe error message returned by the server.

- [ ] **Step 4: Run browser adapter tests and verify GREEN**

Run: `npm test -- src/generate.test.ts`

Expected: all browser adapter tests PASS.

- [ ] **Step 5: Write the failing UI-facing state change**

Update `src/result.test.ts` so it retains only the blank-input helper assertion, and rename the helper in `src/result.ts` to `getRequirementError(requirement: string): string | null`. Run `npm test -- src/result.test.ts` before updating the implementation.

Expected: FAIL because `getRequirementError` is not exported.

- [ ] **Step 6: Connect App to the API**

Implement `getRequirementError` to return `请先输入需求内容。` for blank input and `null` otherwise. In `src/App.tsx`, add `isLoading`, make `handleGenerate` async, validate before requesting, set the loading label to `正在生成…`, disable the button during the request, set the returned result, and show caught `Error.message` or the generic message. Use `finally` to restore loading state.

Update `.result-panel p` with `white-space: pre-wrap`; add a disabled button style and `aria-busy={isLoading}`.

- [ ] **Step 7: Run all frontend tests and build**

Run:

```bash
npm test -- src/result.test.ts src/generate.test.ts
npm run build
```

Expected: frontend tests PASS and build exits `0`.

- [ ] **Step 8: Commit the React integration**

```bash
git add src/generate.ts src/generate.test.ts src/result.ts src/result.test.ts src/App.tsx src/App.css
git commit -m "feat: connect requirement form to API"
```

### Task 4: Development workflow, documentation, and end-to-end verification

**Files:**
- Modify: `vite.config.ts`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `README.md`

**Interfaces:**
- Consumes: API server on `http://localhost:3001` and client request path `/api/generate`.
- Produces: `npm run dev`, which runs Vite and Express together; documented local setup.

- [ ] **Step 1: Install the process runner and configure scripts**

Run:

```bash
npm install --save-dev concurrently
npm pkg set scripts.dev:client="vite"
npm pkg set scripts.dev="concurrently -k -n client,server -c blue,green \"npm:dev:client\" \"npm:dev:server\""
```

Expected: `npm run dev` owns both processes and stops both when either is terminated.

- [ ] **Step 2: Configure the Vite proxy**

Update `vite.config.ts`:

```ts
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
```

- [ ] **Step 3: Document setup and API usage**

Replace the placeholder README text with exact steps: copy `.env.example` to `.env`, set `DEEPSEEK_API_KEY`, run `npm install`, run `npm run dev`, and open the Vite URL. Document `npm run dev:client`, `npm run dev:server`, `npm test`, `npm run build`, and a curl example for `POST /api/generate`. State explicitly that `.env` must not be committed.

- [ ] **Step 4: Run the full verification suite**

Run:

```bash
npm test
npm run build
git diff --check
```

Expected: all tests PASS, build exits `0`, and `git diff --check` prints nothing.

- [ ] **Step 5: Verify the secret boundary**

Run:

```bash
test ! -f .env || git check-ignore -q .env
! rg -n "DEEPSEEK_API_KEY|server-secret|replace_with_your_deepseek_api_key" dist src
```

Expected: `.env` is absent or ignored, and no key variable or test sentinel appears in browser source or `dist`.

- [ ] **Step 6: Smoke-test local routing without a real Key**

Start `npm run dev`, then in another terminal run:

```bash
curl -sS -X POST http://localhost:5173/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"requirement":""}'
```

Expected: Vite proxy reaches Express and returns status `400` with `{"error":"请提供有效的需求内容。"}` without contacting DeepSeek.

- [ ] **Step 7: Commit workflow and documentation**

```bash
git add vite.config.ts package.json package-lock.json README.md
git commit -m "docs: add full-stack development workflow"
```
