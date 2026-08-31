# DeepSeek 技术方案生成链路设计

## 目标

把现有的本地占位交互替换为完整生成链路：React 页面提交需求，服务端调用 DeepSeek，并把生成的中文技术方案返回页面。DeepSeek API Key 只保存在服务端环境变量中，不进入浏览器代码、接口响应或版本库。

## 范围

本次包含：

- 新增独立 TypeScript 后端服务。
- 新增 `POST /api/generate` 接口。
- 接入 DeepSeek `deepseek-chat` 模型。
- 把现有 React 生成按钮接入接口。
- 增加开发代理、前后端联合启动脚本、环境变量示例及自动化测试。

本次不包含用户认证、历史记录、流式输出、数据库、限流和生产部署配置。

## 架构

采用独立 Express 服务，通过 Node.js 原生 `fetch` 调用 DeepSeek OpenAI 兼容接口。前端始终请求同源路径 `/api/generate`；开发环境由 Vite 把 `/api` 代理到后端。

```text
React 页面
  -> POST /api/generate { requirement }
  -> Express 服务
  -> DeepSeek chat/completions
  -> { result }
  -> React 结果面板
```

独立服务让密钥边界明确，也为后续独立部署保留空间。使用原生 `fetch` 可以避免只为一次兼容接口调用引入 OpenAI SDK。

## 服务端组件

`server/index.ts` 负责创建和启动 HTTP 服务。可测试的请求处理与 DeepSeek 调用逻辑拆分为独立模块，避免测试必须监听真实端口或访问真实外部服务。

服务端启动时通过 `dotenv` 读取项目根目录 `.env`：

```ini
DEEPSEEK_API_KEY=xxx
```

服务端使用以下 DeepSeek 配置：

- 地址：`https://api.deepseek.com/chat/completions`
- 模型：`deepseek-chat`
- 鉴权：`Authorization: Bearer <DEEPSEEK_API_KEY>`
- system message：要求返回结构清晰、可执行的中文技术方案
- user message：用户提交的需求原文

## 接口契约

请求：

```http
POST /api/generate
Content-Type: application/json

{
  "requirement": "设计一个支持单点登录的内部知识库系统"
}
```

成功响应：

```json
{
  "result": "生成的技术方案"
}
```

错误响应统一使用：

```json
{
  "error": "适合展示给用户的错误信息"
}
```

状态码约定：

- `400`：请求体缺少非空字符串 `requirement`。
- `500`：服务端未配置 API Key，或 DeepSeek 返回无法解析的成功响应。
- `502`：DeepSeek 请求失败或返回非成功状态。

错误响应不得包含 API Key、Authorization 请求头或 DeepSeek 原始错误体。

## 前端交互

现有页面布局保持不变，生成按钮改为异步提交：

1. 空输入在前端直接提示，不发送请求。
2. 提交后按钮进入禁用和加载状态，防止重复提交。
3. 成功后将 `result` 展示在现有结果面板中，并保留换行。
4. 失败后在结果面板显示接口提供的安全错误信息；响应格式无效或网络失败时显示通用提示。
5. 请求结束后恢复按钮状态。

## 开发体验与配置

- `.gitignore` 明确忽略 `.env` 和 `.env.*`，但保留 `.env.example`。
- `.env.example` 只包含变量名和占位值。
- Vite 将 `/api` 代理到本地后端端口。
- `npm run dev` 并行启动 Vite 与服务端。
- 提供单独的前端和后端开发命令，便于诊断。
- README 说明环境配置、启动方式和接口示例。

## 测试策略

按测试驱动方式实现：先写会因功能缺失而失败的测试，再写最小实现。

服务端测试覆盖：

- 空白或无效 `requirement` 返回 `400`，且不调用 DeepSeek。
- 有效请求正确构造 DeepSeek 调用并返回生成结果。
- 缺少 API Key 返回安全的 `500` 错误。
- DeepSeek 非成功响应映射为安全的 `502` 错误。
- DeepSeek 成功响应缺少文本时返回安全的 `500` 错误。

前端可测试逻辑覆盖：

- 空输入仍给出明确提示。
- 成功响应提取 `result`。
- 错误响应和网络异常转换为适合页面展示的信息。

最终验证包括完整测试、TypeScript 构建，以及确认前端产物中不包含 API Key。

## 安全边界

- 浏览器不读取 `DEEPSEEK_API_KEY`，也不使用 `VITE_` 前缀保存该值。
- API Key 只由服务端进程读取。
- 日志和错误响应不打印密钥或完整鉴权头。
- `.env` 不提交版本库。
- 接口只接受生成所需的 `requirement` 字段，不允许客户端覆盖模型、上游地址或 system prompt。
